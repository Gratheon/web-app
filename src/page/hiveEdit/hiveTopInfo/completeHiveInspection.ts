import { apiClient } from '@/api'
import { getBoxes } from '@/models/boxes'
import { getFamilyByHive } from '@/models/family'
import { Frame, getFramesByHive } from '@/models/frames'
import { collectFrameSideIDsFromFrames } from '@/models/frameSide'
import {
	deleteCellsByFrameSideIDs,
	getHiveInspectionStats,
} from '@/models/frameSideCells'
import {
	deleteFilesByFrameSideIDs,
	hasPendingCellsDetection,
} from '@/models/frameSideFile'
import { getHive, Hive, updateHive } from '@/models/hive'
import { addHiveLog, hiveLogActions } from '@/models/hiveLog'
import type { FieldNotes } from '@/models/fieldInspection'
import { InspectionSnapshot } from '@/models/inspections'

import { toDateInputValue, toInspectionTimestamp } from './inspectionDates'

const ADD_INSPECTION_MUTATION = `mutation addInspection($inspection: InspectionInput!) {
	addInspection(inspection: $inspection) {
		id
	}
}`

const CLONE_FRAMES_MUTATION = `mutation cloneFramesForInspection($frameSideIDs: [ID], $inspectionId: ID!) {
	cloneFramesForInspection(frameSideIDs: $frameSideIDs, inspectionId: $inspectionId)
}`

type CompleteOptions = {
	fieldNotes?: FieldNotes
	/** Inspection created by an interrupted attempt, continues from there */
	inspectionId?: string
	onCreated?: (inspectionId: string) => Promise<void>
}

/**
 * Archives the current hive state (from the local cache) as an inspection,
 * then resets photos and frame statistics for the next one.
 */
export async function completeHiveInspection(
	hiveId: number,
	dateValue: string,
	{ fieldNotes, inspectionId, onCreated }: CompleteOptions = {}
): Promise<string> {
	const hive = await getHive(hiveId)
	if (!hive) {
		throw new Error('Hive was not found.')
	}

	const frames = await getFramesByHive(hiveId)
	const frameSideIDs = collectFrameSideIDsFromFrames(frames)

	if (!inspectionId) {
		inspectionId = await createInspection(hive, frames, dateValue, fieldNotes)
		await onCreated?.(inspectionId)
	}

	const cloned = await apiClient
		.mutation(CLONE_FRAMES_MUTATION, { inspectionId, frameSideIDs })
		.toPromise()
	if (cloned.error) {
		throw cloned.error
	}

	await deleteCellsByFrameSideIDs(frameSideIDs)
	await deleteFilesByFrameSideIDs(frameSideIDs)
	await updateHive({
		...hive,
		inspectionCount: (hive.inspectionCount || 0) + 1,
	})

	try {
		await addHiveLog({
			hiveId,
			action: hiveLogActions.INSPECTION,
			title: 'Inspection created',
			details: `Inspection #${inspectionId} captured for ${dateValue}.`,
			dedupeKey: `inspection:${inspectionId}`,
		})
	} catch (error) {
		// The inspection itself is saved, a missing log entry must not look like a failure
		console.error('Failed to log inspection', error)
	}

	return inspectionId
}

async function createInspection(
	hive: Hive,
	frames: Frame[],
	dateValue: string,
	fieldNotes?: FieldNotes
): Promise<string> {
	const hiveId = hive.id
	const snapshot: InspectionSnapshot = {
		hive,
		family: await getFamilyByHive(hiveId),
		boxes: await getBoxes({ hiveId }),
		frames,
		cellStats: await getHiveInspectionStats(frames),
		isAnalysisPending: await hasPendingCellsDetection(
			collectFrameSideIDsFromFrames(frames)
		),
		...(fieldNotes ? { fieldNotes } : {}),
	}

	const inspection: { hiveId: number; data: string; added?: string } = {
		hiveId,
		data: JSON.stringify(snapshot),
	}
	// The server uses the current time by default, which is more precise for today
	if (dateValue !== toDateInputValue(new Date())) {
		inspection.added = toInspectionTimestamp(dateValue)
	}

	const created = await apiClient
		.mutation(ADD_INSPECTION_MUTATION, { inspection })
		.toPromise()
	if (created.error) {
		throw created.error
	}
	const inspectionId = created.data?.addInspection?.id
	if (!inspectionId) {
		throw new Error('Inspection was not created.')
	}
	return String(inspectionId)
}

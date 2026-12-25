import { apiClient } from '@/api'
import { getBoxes } from '@/models/boxes'
import { getFamilyByHive } from '@/models/family'
import { getFramesByHive } from '@/models/frames'
import { collectFrameSideIDsFromFrames } from '@/models/frameSide'
import {
	deleteCellsByFrameSideIDs,
	getHiveInspectionStats,
} from '@/models/frameSideCells'
import {
	deleteFilesByFrameSideIDs,
	hasPendingCellsDetection,
} from '@/models/frameSideFile'
import { getHive, updateHive } from '@/models/hive'
import { addHiveLog, hiveLogActions } from '@/models/hiveLog'
import { InspectionSnapshot } from '@/models/inspections'

import { toDateInputValue, toStartOfDayIso } from './inspectionDates'

const ADD_INSPECTION_MUTATION = `mutation addInspection($inspection: InspectionInput!) {
	addInspection(inspection: $inspection) {
		id
	}
}`

const CLONE_FRAMES_MUTATION = `mutation cloneFramesForInspection($frameSideIDs: [ID], $inspectionId: ID!) {
	cloneFramesForInspection(frameSideIDs: $frameSideIDs, inspectionId: $inspectionId)
}`

function toInspectionError(error: Error) {
	if (/"added" is not defined/.test(error.message)) {
		return new Error(
			'The server cannot save inspections with a past date yet. Choose the current date.'
		)
	}
	return error
}

/**
 * Archives the current hive state (from the local cache) as an inspection,
 * then resets photos and frame statistics for the next one.
 */
export async function completeHiveInspection(
	hiveId: number,
	dateValue: string
): Promise<string> {
	const hive = await getHive(hiveId)
	if (!hive) {
		throw new Error('Hive was not found.')
	}

	const boxes = await getBoxes({ hiveId })
	const family = await getFamilyByHive(hiveId)
	const frames = await getFramesByHive(hiveId)
	const frameSideIDs = collectFrameSideIDsFromFrames(frames)
	const cellStats = await getHiveInspectionStats(frames)
	const snapshot: InspectionSnapshot = {
		hive,
		family,
		boxes,
		frames,
		cellStats,
		isAnalysisPending: await hasPendingCellsDetection(frameSideIDs),
	}

	const inspection: { hiveId: number; data: string; added?: string } = {
		hiveId,
		data: JSON.stringify(snapshot),
	}
	// The server uses the current time by default, and versions of swarm-api
	// without InspectionInput.added reject the whole mutation if it is sent.
	if (dateValue !== toDateInputValue(new Date())) {
		inspection.added = toStartOfDayIso(dateValue)
	}

	const created = await apiClient
		.mutation(ADD_INSPECTION_MUTATION, { inspection })
		.toPromise()
	if (created.error) {
		throw toInspectionError(created.error)
	}
	const inspectionId = created.data?.addInspection?.id
	if (!inspectionId) {
		throw new Error('Inspection was not created.')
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

	return String(inspectionId)
}

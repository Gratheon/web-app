import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef } from 'react'

import { apiClient, gql, useMutation, useUploadMutation } from '@/api'
import { getPreferredLanguage } from '@/config/languages'
import {
	getCurrentUserId,
	getPendingWork,
	updateFieldInspection,
} from '@/models/fieldInspection'
import { removeFrameSidePhoto } from '@/models/frameSideFile'
import { completeHiveInspection } from '@/page/hiveEdit/hiveTopInfo/completeHiveInspection'
import { toDateInputValue } from '@/page/hiveEdit/hiveTopInfo/inspectionDates'
import { fetchHiveState } from '@/page/inspections/queries'
import { useFramePhotoUpload } from '@/page/inspections/useFramePhotoUpload'

import { SyncActions, syncFieldInspections } from './sync'

const RETRY_INTERVAL_MS = 30_000

const RECENT_INSPECTIONS_QUERY = gql`
	query recentInspections($hiveId: ID!) {
		inspections(hiveId: $hiveId, limit: 10) {
			id
			hiveId
			added
			data
		}
	}
`

/** Finds an inspection that was created, but the reply about it was lost. */
async function findCreatedInspection(hiveId: number, fieldId: string) {
	const result = await apiClient
		.query(
			RECENT_INSPECTIONS_QUERY,
			{ hiveId },
			{ requestPolicy: 'network-only' }
		)
		.toPromise()
	// Offline, the exchange clears `error` and answers from the cache
	const error = result.error || (result as any).originalError
	if (error) throw error

	return result.data?.inspections?.find((inspection: any) =>
		inspection.data?.includes(fieldId)
	)?.id
}

/** Mounted once for the whole app: uploads continue while the user browses other pages. */
export default function FieldInspectionSync() {
	const uploadPhoto = useFramePhotoUpload()
	const [removePhoto] = useMutation(gql`
		mutation removeFileFromFrameSide($frameSideId: ID!, $fileId: ID!) {
			removeFileFromFrameSide(frameSideId: $frameSideId, fileId: $fileId)
		}
	`)
	const [uploadVoiceNote] = useUploadMutation(gql`
		mutation uploadVoiceNote($file: Upload!, $langCode: String) {
			uploadVoiceNote(file: $file, langCode: $langCode) {
				url
				transcript
			}
		}
	`) as [(payload: { file: File; langCode: string }) => Promise<any>, unknown]
	const work = useLiveQuery(getPendingWork, [], '')
	const running = useRef(false)

	const actions: SyncActions = {
		async uploadPhoto(file, frameSideId, hiveId, options) {
			await uploadPhoto(file, frameSideId, hiveId, options)
		},
		async removePhoto(frameSideId, fileId) {
			const result = await removePhoto({ frameSideId, fileId })
			if (result?.error) throw result.error
			await removeFrameSidePhoto(frameSideId, fileId)
		},
		async uploadVoiceNote(file) {
			const result = await uploadVoiceNote({
				file,
				langCode: getPreferredLanguage(),
			})
			const note = result?.data?.uploadVoiceNote
			if (result?.error || !note) {
				throw result?.error || new Error('Upload failed')
			}
			return note
		},
		async complete(inspection, fieldNotes) {
			const { hiveId, id, startedAt } = inspection
			// The snapshot is made from the local cache, so bring it up to date first
			await fetchHiveState(hiveId)
			const inspectionId =
				inspection.inspectionId ||
				(inspection.completionStarted
					? await findCreatedInspection(hiveId, id)
					: undefined)

			await updateFieldInspection(hiveId, { completionStarted: true })
			return completeHiveInspection(
				hiveId,
				toDateInputValue(new Date(startedAt)),
				{
					fieldNotes,
					inspectionId,
					onCreated: (createdId) =>
						updateFieldInspection(hiveId, { inspectionId: createdId }),
				}
			)
		},
	}
	const actionsRef = useRef(actions)
	actionsRef.current = actions

	async function run() {
		const userId = getCurrentUserId()
		if (!userId || running.current) return
		running.current = true
		const sync = () => syncFieldInspections(userId, actionsRef.current)
		try {
			if (navigator.locks) {
				// Another open tab may be uploading the same files
				await navigator.locks.request(
					'field-inspections-sync',
					{ ifAvailable: true },
					async (lock) => {
						if (lock) await sync()
					}
				)
			} else {
				await sync()
			}
		} catch (error) {
			console.error('Field inspection sync failed', error)
		} finally {
			running.current = false
		}
	}

	useEffect(() => {
		if (!work) return
		run()
		// Also covers work added while the previous run was ending
		const interval = setInterval(run, RETRY_INTERVAL_MS)
		window.addEventListener('online', run)
		return () => {
			clearInterval(interval)
			window.removeEventListener('online', run)
		}
	}, [work])

	return null
}

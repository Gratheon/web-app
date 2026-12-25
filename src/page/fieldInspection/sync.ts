import {
	buildFieldNotes,
	deleteMedia,
	FieldInspection,
	FieldMedia,
	FieldNotes,
	getNextMedia,
	listInspectionsToComplete,
	listMedia,
	markFieldInspectionDone,
	updateFieldInspection,
	updateMedia,
	UploadedPhoto,
} from '@/models/fieldInspection'

export type SyncActions = {
	uploadPhoto: (
		file: File,
		frameSideId: number,
		hiveId: number,
		options: {
			uploaded?: UploadedPhoto
			onUploaded: (photo: UploadedPhoto) => Promise<void>
		}
	) => Promise<void>
	removePhoto: (frameSideId: number, fileId: number) => Promise<void>
	uploadVoiceNote: (
		file: File
	) => Promise<{ url: string; transcript: string | null }>
	complete: (
		inspection: FieldInspection,
		fieldNotes: FieldNotes
	) => Promise<string>
}

/**
 * Uploads everything recorded on the device, then completes finished inspections.
 * Stops on a network error to be called again later. Other errors are stored
 * for the user to decide, so that one bad file does not block the rest.
 */
export async function syncFieldInspections(
	userId: string,
	actions: SyncActions
): Promise<void> {
	let item: FieldMedia | undefined
	while ((item = await getNextMedia(userId))) {
		try {
			await syncMedia(item, actions)
		} catch (error) {
			if (isNetworkError(error)) return
			console.error('Failed to synchronize a field recording', error)
			await updateMedia(item.id, { error: getMessage(error) })
		}
	}

	for (const inspection of await listInspectionsToComplete(userId)) {
		try {
			const media = await listMedia(inspection.hiveId)
			const inspectionId = await actions.complete(
				inspection,
				buildFieldNotes(inspection, media)
			)
			await markFieldInspectionDone(inspection.hiveId, inspectionId)
		} catch (error) {
			if (isNetworkError(error)) return
			console.error('Failed to complete a field inspection', error)
			await updateFieldInspection(inspection.hiveId, {
				error: getMessage(error),
			})
		}
	}
}

async function syncMedia(item: FieldMedia, actions: SyncActions) {
	if (item.discarded) {
		if (item.kind === 'photo' && item.uploaded) {
			await actions.removePhoto(Number(item.key), item.uploaded.id)
		}
		await deleteMedia(item.id)
		return
	}

	if (item.kind === 'photo') {
		await actions.uploadPhoto(item.file!, Number(item.key), item.hiveId, {
			uploaded: item.uploaded,
			// Kept for a retry, otherwise a lost reply would attach the photo twice
			onUploaded: (uploaded) => updateMedia(item.id, { uploaded }),
		})
		await updateMedia(item.id, { status: 'done' })
		return
	}

	const { url, transcript } = await actions.uploadVoiceNote(item.file!)
	await updateMedia(item.id, { status: 'done', url, transcript })
}

function isNetworkError(error: any) {
	return Boolean(error?.networkError) || navigator.onLine === false
}

function getMessage(error: unknown) {
	return error instanceof Error ? error.message : String(error)
}

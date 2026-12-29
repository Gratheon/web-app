import Dexie, { Table } from 'dexie'

import { getToken } from '@/user'

// An inspection recorded at the hive. It lives on the device until everything
// is uploaded, because there is often no connection in the apiary.

export type FieldStep = {
	frameSideId: number
	section: number
	frame: number
	side: 'left' | 'right'
	/** Photo that was on the frame side before this inspection */
	existingFileId?: number
}

export type FieldEntry = {
	tags: string[]
	text: string
	skipped?: boolean
}

export type FieldInspection = {
	/** Stored in the snapshot too, to recognize it when the server reply is lost */
	id: string
	hiveId: number
	apiaryId: number
	hiveNumber?: number
	userId: string
	startedAt: string
	status: 'draft' | 'finishing' | 'done'
	steps: FieldStep[]
	/** Equals to the number of steps on the summary screen */
	currentStep: number
	entries: Record<string, FieldEntry>
	completionStarted?: boolean
	inspectionId?: string
	error?: string
}

export type UploadedPhoto = { id: number; url: string; resizes: any[] }

export type FieldMedia = {
	id: string
	kind: 'photo' | 'audio'
	hiveId: number
	userId: string
	/** Frame side ID, HIVE_KEY for recordings */
	key: string
	createdAt: number
	file?: File
	uploaded?: UploadedPhoto
	status: 'new' | 'done'
	/** Replaced or deleted by the user, has to be removed from the server too */
	discarded?: boolean
	url?: string
	/** Null when the server could not transcribe the recording */
	transcript?: string | null
	error?: string
}

/** What is saved in the inspection snapshot */
export type FieldNote = {
	/** Null for a note about the whole hive */
	frameSideId: number | null
	section?: number
	frame?: number
	side?: 'left' | 'right'
	tags: string[]
	text: string
	audio: Array<{ url: string; transcript: string | null }>
}

export type FieldNotes = {
	id: string
	startedAt: string
	notes: FieldNote[]
	sidesWithoutPhoto: Array<Pick<FieldStep, 'section' | 'frame' | 'side'>>
}

export const HIVE_KEY = 'hive'
export const EMPTY_ENTRY: FieldEntry = { tags: [], text: '' }

// A separate database: the main one is a cache of the server data which is
// dropped on logout, and photos that are not uploaded yet must survive that.
const fieldDb = new Dexie('gratheon-field-inspections') as Dexie & {
	inspections: Table<FieldInspection, number>
	media: Table<FieldMedia, string>
}
fieldDb.version(1).stores({ inspections: 'hiveId', media: 'id, hiveId' })

/** Recordings of another account on the same device must not be uploaded or shown. */
export function getCurrentUserId(): string | null {
	try {
		const payload = getToken()!.split('.')[1]
		const { user_id } = JSON.parse(
			atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
		)
		return user_id ? String(user_id) : null
	} catch {
		return null
	}
}

export async function getFieldInspection(hiveId: number) {
	const inspection = await fieldDb.inspections.get(hiveId)
	return inspection?.userId === getCurrentUserId() ? inspection : undefined
}

export async function listUnfinishedInspections() {
	const userId = getCurrentUserId()
	return fieldDb.inspections
		.filter((item) => item.userId === userId && item.status !== 'done')
		.toArray()
}

export async function startFieldInspection(
	data: Pick<FieldInspection, 'hiveId' | 'apiaryId' | 'hiveNumber' | 'steps'>
) {
	const userId = getCurrentUserId()
	if (!userId) throw new Error('Authentication required')

	await fieldDb.transaction('rw', fieldDb.inspections, async () => {
		const current = await fieldDb.inspections.get(data.hiveId)
		if (current?.userId === userId && current.status !== 'done') return

		await fieldDb.inspections.put({
			...data,
			id: createId(),
			userId,
			startedAt: new Date().toISOString(),
			status: 'draft',
			currentStep: 0,
			entries: {},
		})
	})

	// Asks the browser not to evict photos that exist only on this device
	navigator.storage?.persist?.().catch(() => {})
}

export async function updateFieldInspection(
	hiveId: number,
	changes: Partial<FieldInspection>
) {
	await fieldDb.inspections.update(hiveId, changes)
}

export async function updateEntry(
	hiveId: number,
	key: string,
	changes: Partial<FieldEntry>
) {
	await fieldDb.inspections
		.where({ hiveId })
		.modify((inspection: FieldInspection) => {
			inspection.entries[key] = {
				...EMPTY_ENTRY,
				...inspection.entries[key],
				...changes,
			}
		})
}

export async function listMedia(hiveId: number) {
	const userId = getCurrentUserId()
	const media = await fieldDb.media
		.where({ hiveId })
		.filter((item) => item.userId === userId)
		.toArray()
	return media.sort((a, b) => a.createdAt - b.createdAt)
}

export async function addPhoto(
	inspection: FieldInspection,
	step: FieldStep,
	file: File
) {
	const { hiveId } = inspection
	const key = String(step.frameSideId)

	await fieldDb.transaction(
		'rw',
		fieldDb.inspections,
		fieldDb.media,
		async () => {
			await fieldDb.media
				.where({ hiveId })
				.filter((item) => item.kind === 'photo' && item.key === key)
				.modify({ discarded: true, error: undefined })

			if (step.existingFileId) {
				await fieldDb.media.add({
					...newMedia(inspection, 'photo', key),
					uploaded: { id: step.existingFileId, url: '', resizes: [] },
					status: 'done',
					discarded: true,
				})
			}

			await fieldDb.media.add({ ...newMedia(inspection, 'photo', key), file })
			await fieldDb.inspections
				.where({ hiveId })
				.modify((item: FieldInspection) => {
					item.steps = item.steps.map((other) =>
						other.frameSideId === step.frameSideId
							? { ...other, existingFileId: undefined }
							: other
					)
				})
			await updateEntry(hiveId, key, { skipped: false })
		}
	)
}

export async function addAudio(inspection: FieldInspection, file: File) {
	await fieldDb.transaction(
		'rw',
		fieldDb.inspections,
		fieldDb.media,
		async () => {
			const current = await fieldDb.inspections.get(inspection.hiveId)
			// Deleted or completed while the recording was being saved, the next
			// inspection of the hive must not get it
			if (current?.id !== inspection.id || current.status === 'done') return
			await fieldDb.media.add({
				...newMedia(inspection, 'audio', HIVE_KEY),
				file,
			})
		}
	)
}

export async function updateMedia(id: string, changes: Partial<FieldMedia>) {
	await fieldDb.media.update(id, changes)
}

export async function deleteMedia(id: string) {
	await fieldDb.media.delete(id)
}

/** Deletes the draft; its uploaded photos are removed from the server by the sync. */
export async function discardFieldInspection(hiveId: number) {
	await fieldDb.transaction(
		'rw',
		fieldDb.inspections,
		fieldDb.media,
		async () => {
			await fieldDb.inspections.delete(hiveId)
			await fieldDb.media
				.where({ hiveId })
				.modify({ discarded: true, error: undefined })
		}
	)
}

export async function markFieldInspectionDone(
	hiveId: number,
	inspectionId: string
) {
	await fieldDb.transaction(
		'rw',
		fieldDb.inspections,
		fieldDb.media,
		async () => {
			await fieldDb.media.where({ hiveId }).delete()
			await fieldDb.inspections.update(hiveId, { status: 'done', inspectionId })
		}
	)
}

export async function retryFailed(hiveId: number) {
	await fieldDb.transaction(
		'rw',
		fieldDb.inspections,
		fieldDb.media,
		async () => {
			await fieldDb.media.where({ hiveId }).modify({ error: undefined })
			await fieldDb.inspections.update(hiveId, { error: undefined })
		}
	)
}

export function isMediaPending(item: FieldMedia) {
	return item.status === 'new' || Boolean(item.discarded)
}

/** Next upload or removal. A photo is uploaded only after the one it replaces is removed. */
export async function getNextMedia(userId: string) {
	const pending = await fieldDb.media
		.filter((item) => item.userId === userId && isMediaPending(item))
		.toArray()
	const isBlocked = (item: FieldMedia) =>
		!item.discarded &&
		pending.some(
			(other) =>
				other.discarded &&
				other.kind === item.kind &&
				other.hiveId === item.hiveId &&
				other.key === item.key
		)

	return pending
		.filter((item) => !item.error && !isBlocked(item))
		.sort((a, b) => a.createdAt - b.createdAt)[0]
}

export async function listInspectionsToComplete(userId: string) {
	const finishing = await fieldDb.inspections
		.filter(
			(item) =>
				item.userId === userId && item.status === 'finishing' && !item.error
		)
		.toArray()
	const ready: FieldInspection[] = []
	for (const inspection of finishing) {
		const media = await fieldDb.media
			.where({ hiveId: inspection.hiveId })
			.toArray()
		if (!media.some(isMediaPending)) ready.push(inspection)
	}
	return ready
}

/** Changes whenever there is something new to synchronize, empty when there is nothing. */
export async function getPendingWork(): Promise<string> {
	const userId = getCurrentUserId()
	if (!userId) return ''
	const next = await getNextMedia(userId)
	const ready = await listInspectionsToComplete(userId)
	return [next?.id, ...ready.map((item) => item.id)].filter(Boolean).join()
}

export function hasNotes(entry?: FieldEntry, media: FieldMedia[] = []) {
	return (
		Boolean(entry?.tags.length || entry?.text.trim()) ||
		media.some((item) => item.kind === 'audio' && !item.discarded)
	)
}

export function buildFieldNotes(
	inspection: FieldInspection,
	media: FieldMedia[]
): FieldNotes {
	const active = media.filter((item) => !item.discarded)
	const byKey = (key: string) => active.filter((item) => item.key === key)
	const toNote = (
		key: string,
		position: Omit<FieldNote, 'tags' | 'text' | 'audio'>
	): FieldNote => ({
		...position,
		tags: inspection.entries[key]?.tags || [],
		text: inspection.entries[key]?.text.trim() || '',
		audio: byKey(key)
			.filter((item) => item.kind === 'audio' && item.url)
			.map(({ url, transcript }) => ({
				url: url!,
				transcript: transcript?.trim() || null,
			})),
	})

	return {
		id: inspection.id,
		startedAt: inspection.startedAt,
		notes: [
			toNote(HIVE_KEY, { frameSideId: null }),
			...inspection.steps.map(({ frameSideId, section, frame, side }) =>
				toNote(String(frameSideId), { frameSideId, section, frame, side })
			),
		].filter((note) => note.tags.length || note.text || note.audio.length),
		sidesWithoutPhoto: inspection.steps
			.filter((step) => !hasPhoto(step, active))
			.map(({ section, frame, side }) => ({ section, frame, side })),
	}
}

export function hasPhoto(step: FieldStep, media: FieldMedia[]) {
	return Boolean(step.existingFileId || findPhoto(step, media))
}

export function findPhoto(step: FieldStep, media: FieldMedia[]) {
	return media.find(
		(item) =>
			item.kind === 'photo' &&
			!item.discarded &&
			item.key === String(step.frameSideId)
	)
}

function newMedia(
	{ hiveId, userId }: FieldInspection,
	kind: FieldMedia['kind'],
	key: string
): FieldMedia {
	return {
		id: createId(),
		kind,
		hiveId,
		userId,
		key,
		createdAt: Date.now(),
		status: 'new',
	}
}

function createId() {
	// crypto.randomUUID is not available on plain http (dev server opened from a phone)
	return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
		byte.toString(16).padStart(2, '0')
	).join('')
}

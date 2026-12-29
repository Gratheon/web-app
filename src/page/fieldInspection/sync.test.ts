import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const user = vi.hoisted(() => ({ id: 0 }))
vi.mock('@/user', () => ({
	getToken: () => `h.${btoa(JSON.stringify({ user_id: user.id }))}.s`,
}))

import {
	addAudio,
	addPhoto,
	discardFieldInspection,
	getFieldInspection,
	getPendingWork,
	HIVE_KEY,
	listMedia,
	listUnfinishedInspections,
	retryFailed,
	startFieldInspection,
	updateEntry,
	updateFieldInspection,
} from '@/models/fieldInspection'

import { SyncActions, syncFieldInspections } from './sync'

const networkError = Object.assign(new Error('offline'), { networkError: {} })
// jsdom File objects can not be cloned into fake-indexeddb
const file = (name: string) => ({ name }) as unknown as File
const steps = [
	{ frameSideId: 11, section: 1, frame: 1, side: 'left' as const },
	{ frameSideId: 12, section: 1, frame: 1, side: 'right' as const },
]

let hiveId = 0
let nextFileId = 100
let actions: { [K in keyof SyncActions]: ReturnType<typeof vi.fn> }

const sync = () => syncFieldInspections(String(user.id), actions as any)
const current = async () => (await getFieldInspection(hiveId))!
const start = (data: any = steps) =>
	startFieldInspection({ hiveId, apiaryId: 1, steps: data })

describe('field inspection sync', () => {
	beforeEach(async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		// Every test has its own user, so that data of other tests is not synced
		user.id++
		hiveId++
		actions = {
			uploadPhoto: vi.fn(async (_file, _side, _hive, options) => {
				if (!options.uploaded) {
					await options.onUploaded({ id: nextFileId++, url: 'u', resizes: [] })
				}
			}),
			removePhoto: vi.fn(async () => {}),
			uploadVoiceNote: vi.fn(async () => ({
				url: 'note.wav',
				transcript: 'Queen seen',
			})),
			complete: vi.fn(async () => '77'),
		}
		await start()
	})

	it('completes the inspection with notes after everything is uploaded', async () => {
		await addPhoto(await current(), steps[0], file('a.jpg'))
		await addAudio(await current(), file('note.wav'))
		await updateEntry(hiveId, HIVE_KEY, { text: ' Calm bees ' })
		await updateEntry(hiveId, '11', { tags: ['EGGS'] })
		await sync()
		expect(actions.complete).not.toHaveBeenCalled()

		await updateFieldInspection(hiveId, { status: 'finishing' })
		await sync()

		const { id, startedAt } = await current()
		expect(actions.complete.mock.calls[0][1]).toEqual({
			id,
			startedAt,
			notes: [
				{
					frameSideId: null,
					tags: [],
					text: 'Calm bees',
					audio: [{ url: 'note.wav', transcript: 'Queen seen' }],
				},
				{
					frameSideId: 11,
					section: 1,
					frame: 1,
					side: 'left',
					tags: ['EGGS'],
					text: '',
					audio: [],
				},
			],
			sidesWithoutPhoto: [{ section: 1, frame: 1, side: 'right' }],
		})
		expect(await current()).toMatchObject({
			status: 'done',
			inspectionId: '77',
		})
		expect(await listMedia(hiveId)).toEqual([])
		expect(await listUnfinishedInspections()).toEqual([])
		expect(await getPendingWork()).toBe('')
	})

	it('keeps everything on the device without a connection', async () => {
		await addPhoto(await current(), steps[0], file('a.jpg'))
		await updateFieldInspection(hiveId, { status: 'finishing' })
		actions.uploadPhoto.mockRejectedValueOnce(networkError)

		await sync()
		expect(actions.complete).not.toHaveBeenCalled()
		expect(await listMedia(hiveId)).toMatchObject([{ status: 'new' }])
		expect((await current()).error).toBeUndefined()
		expect(await getPendingWork()).not.toBe('')

		await sync()
		expect(actions.complete).toHaveBeenCalledTimes(1)
	})

	it('does not upload the file again when only attaching it failed', async () => {
		await addPhoto(await current(), steps[0], file('a.jpg'))
		actions.uploadPhoto.mockImplementationOnce(
			async (_file, _side, _hive, options) => {
				await options.onUploaded({ id: 5, url: 'u', resizes: [] })
				throw networkError
			}
		)
		await sync()
		await sync()

		expect(actions.uploadPhoto.mock.calls[1][3].uploaded.id).toBe(5)
		expect(await listMedia(hiveId)).toMatchObject([{ status: 'done' }])
	})

	it('removes an uploaded photo before uploading its replacement', async () => {
		await addPhoto(await current(), steps[0], file('a.jpg'))
		await sync()
		const [{ uploaded }] = await listMedia(hiveId)
		await addPhoto(await current(), steps[0], file('b.jpg'))
		await sync()

		expect(actions.removePhoto).toHaveBeenCalledWith(11, uploaded!.id)
		expect(actions.removePhoto.mock.invocationCallOrder[0]).toBeLessThan(
			actions.uploadPhoto.mock.invocationCallOrder[1]
		)
		expect(await listMedia(hiveId)).toMatchObject([{ file: { name: 'b.jpg' } }])
	})

	it('does not add a second photo when the old one was not removed', async () => {
		await addPhoto(await current(), steps[0], file('a.jpg'))
		await sync()
		await addPhoto(await current(), steps[0], file('b.jpg'))
		await updateFieldInspection(hiveId, { status: 'finishing' })
		actions.removePhoto.mockRejectedValueOnce(new Error('rejected'))
		await sync()

		expect(actions.uploadPhoto).toHaveBeenCalledTimes(1)
		expect(actions.complete).not.toHaveBeenCalled()

		await retryFailed(hiveId)
		await sync()
		expect(actions.uploadPhoto).toHaveBeenCalledTimes(2)
		expect(actions.complete).toHaveBeenCalledTimes(1)
	})

	it('removes a photo replaced while it was being uploaded', async () => {
		await addPhoto(await current(), steps[0], file('a.jpg'))
		actions.uploadPhoto.mockImplementationOnce(
			async (_file, _side, _hive, options) => {
				await addPhoto(await current(), steps[0], file('b.jpg'))
				await options.onUploaded({ id: 5, url: 'u', resizes: [] })
			}
		)
		await sync()

		expect(actions.removePhoto).toHaveBeenCalledWith(11, 5)
		expect(await listMedia(hiveId)).toMatchObject([
			{ file: { name: 'b.jpg' }, status: 'done' },
		])
	})

	it('replaces a photo that was on the frame before the inspection', async () => {
		await discardFieldInspection(hiveId)
		await start([{ ...steps[0], existingFileId: 9 }])
		const [step] = (await current()).steps
		await addPhoto(await current(), step, file('a.jpg'))
		await sync()

		expect(actions.removePhoto).toHaveBeenCalledWith(11, 9)
		expect((await current()).steps[0].existingFileId).toBeUndefined()
	})

	it('uploads the rest when one file is rejected and waits for the user', async () => {
		await addPhoto(await current(), steps[0], file('a.jpg'))
		await addPhoto(await current(), steps[1], file('b.jpg'))
		await updateFieldInspection(hiveId, { status: 'finishing' })
		actions.uploadPhoto.mockRejectedValueOnce(new Error('bad file'))
		await sync()

		const media = await listMedia(hiveId)
		expect(media.map((item) => item.error).filter(Boolean)).toEqual([
			'bad file',
		])
		expect(media.filter((item) => item.status === 'done')).toHaveLength(1)
		expect(actions.complete).not.toHaveBeenCalled()

		await retryFailed(hiveId)
		await sync()
		expect(actions.complete).toHaveBeenCalledTimes(1)
	})

	it('does not retry a rejected completion without the user', async () => {
		await updateFieldInspection(hiveId, { status: 'finishing' })
		actions.complete.mockRejectedValue(new Error('rejected'))
		await sync()
		await sync()

		expect(actions.complete).toHaveBeenCalledTimes(1)
		expect(await current()).toMatchObject({
			status: 'finishing',
			error: 'rejected',
		})
	})

	it('removes uploaded photos of a deleted inspection', async () => {
		await addPhoto(await current(), steps[0], file('a.jpg'))
		await sync()
		await discardFieldInspection(hiveId)
		await sync()

		expect(actions.removePhoto).toHaveBeenCalledTimes(1)
		expect(await listMedia(hiveId)).toEqual([])
	})

	it('hides recordings from another account and does not upload them', async () => {
		await addPhoto(await current(), steps[0], file('a.jpg'))
		user.id++
		await sync()

		expect(actions.uploadPhoto).not.toHaveBeenCalled()
		expect(await getFieldInspection(hiveId)).toBeUndefined()
		expect(await listUnfinishedInspections()).toEqual([])
		expect(await getPendingWork()).toBe('')
	})

	it('ignores a recording that ends after the inspection is deleted', async () => {
		const deleted = await current()
		await discardFieldInspection(hiveId)
		await start()
		await addAudio(deleted, file('note.wav'))

		expect(await listMedia(hiveId)).toEqual([])
	})

	it('continues an unfinished inspection instead of starting a new one', async () => {
		const { id } = await current()
		await start()
		expect((await current()).id).toBe(id)
	})
})

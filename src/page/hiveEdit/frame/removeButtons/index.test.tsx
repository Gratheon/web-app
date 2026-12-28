import 'fake-indexeddb/auto'
import { render } from 'preact'
import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from 'vitest'

import { schemaObject } from '@/api/schema'
import { db, syncGraphqlSchemaToIndexDB } from '@/models/db'
import frameSideFileModel, {
	getFrameSideFile,
	updateFrameSideFile,
} from '@/models/frameSideFile'
import {
	getFrameSideCells,
	updateFrameSideCells,
} from '@/models/frameSideCells'
import { getFrameSide, upsertFrameSide } from '@/models/frameSide'
import RemoveButtons from './index'

const { mutate } = vi.hoisted(() => ({ mutate: vi.fn() }))

// Both libraries resolve to real React under vitest, which cannot render inside Preact
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }))
vi.mock('dexie-react-hooks', async () => {
	const { useEffect, useState } = await import('preact/hooks')
	const { liveQuery } = await import('dexie')
	return {
		useLiveQuery: (querier, deps, defaultValue) => {
			const [value, setValue] = useState(defaultValue)
			useEffect(() => {
				const subscription = liveQuery(querier).subscribe(setValue)
				return () => subscription.unsubscribe()
			}, deps)
			return value
		},
	}
})
vi.mock('@/api', () => ({
	gql: (parts: TemplateStringsArray) => parts.join(''),
	useMutation: () => [mutate, {}],
}))
vi.mock('@/shared/translate', () => ({
	default: ({ children }) => children,
	useTranslation: (text: string) => text,
}))
vi.mock('@/shared/messageError', () => ({
	default: ({ error }) => (error ? <p role="alert">{error.message}</p> : null),
}))

const SIDE = 11
const FILE = 501
let container: HTMLDivElement
const onRemoveFrame = vi.fn()

const button = (text: string) =>
	[...container.querySelectorAll('button')].find(
		(node) => node.textContent.trim() === text
	)
const menuTrigger = () =>
	container.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')
const openDialog = async () => {
	await vi.waitFor(() => expect(menuTrigger()).toBeTruthy())
	expect(button('Remove photo')).toBeFalsy()
	menuTrigger().click()
	await vi.waitFor(() => expect(button('Remove photo')).toBeTruthy())
	button('Remove photo').click()
	await vi.waitFor(() => expect(button('Remove')).toBeTruthy())
}

describe('RemoveButtons', () => {
	beforeAll(async () => {
		await syncGraphqlSchemaToIndexDB(schemaObject)
	})

	beforeEach(async () => {
		mutate.mockReset().mockResolvedValue({
			data: { removeFileFromFrameSide: true },
		})
		await upsertFrameSide({ id: SIDE, frameId: 3, isQueenConfirmed: true })
		await updateFrameSideCells({
			id: SIDE,
			frameSideId: SIDE,
			honeyPercent: 40,
		})
		container = document.body.appendChild(document.createElement('div'))
	})

	afterEach(() => {
		render(null, container)
		container.remove()
	})

	const show = async (fileId: number) => {
		await updateFrameSideFile({ id: SIDE, frameSideId: SIDE, fileId } as any)
		render(
			<RemoveButtons frameSideId={SIDE} onRemoveFrame={onRemoveFrame} />,
			container
		)
	}

	it('offers only frame removal without a photo', async () => {
		onRemoveFrame.mockReset()
		render(<RemoveButtons onRemoveFrame={onRemoveFrame} />, container)
		expect(menuTrigger()).toBeFalsy()
		button('Remove frame').click()
		expect(onRemoveFrame).toHaveBeenCalledOnce()
	})

	it('offers other actions in the menu without a photo', async () => {
		const onAction = vi.fn()
		render(
			<RemoveButtons onRemoveFrame={onRemoveFrame}>
				<button onClick={onAction}>Remove box</button>
			</RemoveButtons>,
			container
		)
		expect(button('Remove box')).toBeFalsy()
		menuTrigger().click()
		await vi.waitFor(() => expect(button('Remove box')).toBeTruthy())
		expect(button('Remove photo')).toBeFalsy()
		button('Remove box').click()
		expect(onAction).toHaveBeenCalledOnce()
	})

	it('keeps the photo when the user cancels', async () => {
		await show(FILE)
		await openDialog()
		button('Cancel').click()

		await vi.waitFor(() => expect(button('Cancel')).toBeFalsy())
		expect(mutate).not.toHaveBeenCalled()
		expect(await getFrameSideFile({ frameSideId: SIDE })).toBeTruthy()
	})

	it('keeps the photo and shows the error when the backend fails', async () => {
		mutate.mockResolvedValue({ error: new Error('offline') })
		await show(FILE)
		await openDialog()
		button('Remove').click()

		await vi.waitFor(() =>
			expect(container.querySelector('[role="alert"]')?.textContent).toBe(
				'offline'
			)
		)
		expect(await getFrameSideFile({ frameSideId: SIDE })).toBeTruthy()
	})

	it('clears the photo and its detections, and ignores late responses', async () => {
		await show(FILE)
		await openDialog()
		button('Remove').click()

		await vi.waitFor(() => expect(menuTrigger()).toBeFalsy())
		expect(button('Remove frame')).toBeTruthy()
		expect(mutate).toHaveBeenCalledWith({ frameSideId: SIDE, fileId: FILE })
		await vi.waitFor(async () =>
			expect(await getFrameSide(SIDE)).toMatchObject({
				frameId: 3,
				isQueenConfirmed: false,
			})
		)
		expect(await getFrameSideCells(SIDE)).toMatchObject({ honeyPercent: 0 })

		const respond = (fileId: number) =>
			frameSideFileModel.upsertEntity({ frameSideId: SIDE } as any, {
				file: { id: fileId },
			})
		await updateFrameSideCells({
			id: SIDE,
			frameSideId: SIDE,
			honeyPercent: 40,
		})
		await respond(FILE)
		expect(await getFrameSideCells(SIDE)).toMatchObject({ honeyPercent: 0 })
		expect(await db['frame_side_file'].get(SIDE)).toBeUndefined()

		await respond(FILE + 1)
		expect(await db['frame_side_file'].get(SIDE)).toMatchObject({
			fileId: FILE + 1,
		})
	})
})

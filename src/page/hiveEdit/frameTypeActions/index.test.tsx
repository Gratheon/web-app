import 'fake-indexeddb/auto'
import { render as renderPreact } from 'preact'
import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from 'vitest'

import { db } from '@/models/db'
import { addHiveLog } from '@/models/hiveLog'
import { useFrameSelection } from '../useFrameSelection'
import { renderFrameSlots } from '../boxes/box/FrameSlots'
import FrameTypeActions from './index'

const { mutate, navigate } = vi.hoisted(() => ({
	mutate: vi.fn(),
	navigate: vi.fn(),
}))

// Both libraries resolve to real React under vitest, which cannot render inside Preact
vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }))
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
vi.mock('@/api', () => ({ useMutation: () => [mutate, {}] }))
vi.mock('@/models/hiveLog', async (importOriginal) => ({
	...((await importOriginal()) as any),
	addHiveLog: vi.fn(),
}))
vi.mock('@/shared/translate', () => ({
	default: ({ children }) => children,
	useTranslation: (text: string) => text,
}))

const waitFor = vi.waitFor

let container: HTMLDivElement

const count = () =>
	container.querySelector('[data-testid="selected-frame-count"]')?.textContent
const button = (text: string) =>
	[...container.querySelectorAll('button')].find((node) =>
		node.textContent.includes(text)
	)
const click = (element: Element, init: MouseEventInit = {}) =>
	element.dispatchEvent(
		new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
	)

const BOX = { id: 7, hiveId: 1, type: 'DEEP' }

function Section({ frameId }: { frameId?: string }) {
	const selection = useFrameSelection(String(BOX.id), frameId)
	const { framesDiv } = renderFrameSlots({
		apiaryId: 1,
		box: BOX,
		displayMode: 'list',
		dragHoverIndex: null,
		editable: true,
		frameId: +frameId,
		frameSideId: null,
		frames: selection.boxFrames,
		frameSidesData: [],
		hiveId: 1,
		onFrameRangeSelect: selection.selectRangeTo,
		onNativeDragEnd: () => {},
		onNativeDragOver: () => {},
		onNativeDragStart: () => {},
		onNativeDropAtIndex: () => {},
		queenCellFiles: {},
		selectedFrameIds: selection.selectedFrames.map((frame) => +frame.id),
		setDragHoverIndex: () => {},
		slotRenderStartIndex: 0,
	})

	return (
		<>
			<div>{framesDiv}</div>
			<button onClick={() => selection.shiftFocus(1)}>shift right</button>
			<button onClick={() => selection.shiftFocus(-1)}>shift left</button>
			<FrameTypeActions
				hiveId={1}
				boxId={BOX.id}
				boxFrames={selection.boxFrames}
				selectedFrames={selection.selectedFrames}
			/>
		</>
	)
}

async function renderSection(frameId?: string) {
	renderPreact(<Section frameId={frameId} />, container)
	await waitFor(() => expect(frameNodes()).toHaveLength(5))
}

const frameNodes = () =>
	container.querySelectorAll('[data-frame-clickable="true"]')
// The element that owns the click handler of a frame
const frameBody = (index: number) =>
	frameNodes()[index].firstElementChild.firstElementChild

async function storedTypes() {
	const frames = await db['frame'].where({ boxId: BOX.id }).sortBy('position')
	return frames.map((frame) => frame.type)
}

describe('changing frame types', () => {
	beforeAll(async () => {
		if (!db.isOpen()) {
			db.version(1).stores({ frame: 'id, boxId' })
			await db.open()
		}
	})

	beforeEach(async () => {
		container = document.createElement('div')
		document.body.appendChild(container)
		navigate.mockReset()
		mutate.mockReset().mockResolvedValue({ data: {} })
		vi.mocked(addHiveLog).mockClear()
		await db['frame'].clear()
		await db['frame'].bulkPut(
			['FOUNDATION', 'FOUNDATION', 'FEEDER', 'FOUNDATION', 'VOID'].map(
				(type, i) => ({ id: 101 + i, boxId: BOX.id, position: i + 1, type })
			)
		)
	})

	afterEach(() => {
		renderPreact(null, container)
		container.remove()
	})

	it('converts all foundations of the section and nothing else', async () => {
		await renderSection()

		click(button('Convert foundations'))

		await waitFor(async () =>
			expect(await storedTypes()).toEqual([
				'EMPTY_COMB',
				'EMPTY_COMB',
				'FEEDER',
				'EMPTY_COMB',
				'VOID',
			])
		)
		expect(mutate).toHaveBeenCalledExactlyOnceWith({
			ids: ['101', '102', '104'],
			type: 'EMPTY_COMB',
		})
		expect(addHiveLog).toHaveBeenCalledOnce()
		await waitFor(() => expect(button('Convert foundations')).toBeUndefined())
	})

	it('shift+click selects a range without navigating and skips feeders', async () => {
		await renderSection('102')

		click(frameBody(3), { shiftKey: true })

		await waitFor(() => expect(count()).toBe('(2)'))
		expect(navigate).not.toHaveBeenCalled()

		click(button('To comb'))
		await waitFor(() =>
			expect(mutate).toHaveBeenCalledExactlyOnceWith({
				ids: ['102', '104'],
				type: 'EMPTY_COMB',
			})
		)
	})

	it('plain click still opens the frame', async () => {
		await renderSection('102')

		click(frameBody(3))

		expect(navigate).toHaveBeenCalledExactlyOnceWith(
			expect.stringContaining('/frame/104'),
			{ replace: true }
		)
	})

	it('keyboard steps extend and shrink the selection', async () => {
		await renderSection('101')

		expect(count()).toBe('(1)')
		click(button('shift right'))
		await waitFor(() => expect(count()).toBe('(2)'))
		click(button('shift left'))
		await waitFor(() => expect(count()).toBe('(1)'))
	})

	it('keeps local types and shows the error when backend rejects', async () => {
		mutate.mockResolvedValue({ error: new Error('frame not found') })
		await renderSection('101')

		click(button('To comb'))

		await waitFor(() =>
			expect(container.textContent).toContain('frame not found')
		)
		expect((await storedTypes())[0]).toBe('FOUNDATION')
		expect(addHiveLog).not.toHaveBeenCalled()
	})
})

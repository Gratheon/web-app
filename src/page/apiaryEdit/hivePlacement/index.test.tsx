import { render } from 'preact'
import { act } from 'preact/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
	result: {} as any,
	mutate: vi.fn(),
}))

vi.mock('../../../api', () => ({
	gql: (parts: TemplateStringsArray) => parts.join(''),
	useQuery: () => api.result,
	useMutation: (query: string) => [
		(variables: unknown) => {
			api.mutate(query.match(/mutation (\w+)/)?.[1], variables)
			return Promise.resolve({ data: { addApiaryObstacle: { id: '9' } } })
		},
	],
}))
vi.mock('dexie-react-hooks', () => ({ useLiveQuery: () => [] }))
vi.mock('@/models/boxes', () => ({ getBoxes: vi.fn() }))
vi.mock('../../../shared/hive', () => ({ default: () => null }))
vi.mock('../../../shared/loader', () => ({ default: () => null }))
vi.mock('../../../shared/messageError', () => ({ default: () => null }))
vi.mock('../../../shared/translate', () => ({
	default: ({ children }: { children: any }) => children,
	useTranslation: (text: string) => text,
}))
vi.mock('./Toolbar', () => ({
	default: ({ selectedHive, selectedObstacle, onAddObstacle }: any) => (
		<button
			id="toolbar"
			data-hive={selectedHive || ''}
			data-obstacle={selectedObstacle || ''}
			onClick={() => onAddObstacle('CIRCLE')}
		/>
	),
}))
vi.mock('./Tips', () => ({ default: () => null }))
vi.mock('./HiveList', () => ({ default: () => null }))

import HivePlacement from './index'

const CONTAINER_WIDTH = 1100
// The compass centre is 60 px from the top right corner, the sun is 55 px away from it
const COMPASS = { x: CONTAINER_WIDTH - 60, y: 60 }

const loaded = {
	loading: false,
	data: {
		hivePlacements: [{ hiveId: '1', x: 300, y: 300, rotation: 0 }],
		apiaryObstacles: [
			{ id: '5', type: 'CIRCLE', x: 600, y: 300, radius: 40, rotation: 0 },
		],
	},
}

describe('HivePlacement', () => {
	let root: HTMLDivElement
	let sunPositions: { x: number; y: number }[]

	beforeEach(() => {
		vi.useFakeTimers()
		api.mutate.mockReset()
		api.result = loaded
		sunPositions = []
		const context = new Proxy(
			{
				fillText: (text: string, x: number, y: number) => {
					if (text === '☀️') sunPositions.push({ x, y })
				},
			} as Record<string, unknown>,
			{ get: (target, key: string) => target[key] ?? (() => {}) }
		)
		vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
			context as any
		)
		vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(
			CONTAINER_WIDTH
		)
		vi.spyOn(console, 'log').mockReturnValue()
		vi.stubGlobal(
			'ResizeObserver',
			class {
				observe() {}
				disconnect() {}
			}
		)
		window.innerWidth = 1200
		root = document.createElement('div')
		document.body.appendChild(root)
	})
	afterEach(() => {
		render(null, root)
		root.remove()
		vi.useRealTimers()
		vi.restoreAllMocks()
		vi.unstubAllGlobals()
	})

	const show = async () => {
		await act(() =>
			render(
				<HivePlacement apiaryId="3" hives={[{ id: '1', hiveNumber: 1 }]} />,
				root
			)
		)
		await wait(150)
	}
	const wait = (ms: number) =>
		act(() => {
			vi.advanceTimersByTime(ms)
		})
	const canvas = () => root.querySelector('canvas')
	const toolbar = () => root.querySelector<HTMLElement>('#toolbar')
	const fire = (type: string, x: number, y: number) =>
		act(() => {
			canvas().dispatchEvent(
				new MouseEvent(type, { clientX: x, clientY: y, bubbles: true })
			)
		})
	const press = async (x: number, y: number) => {
		await fire('mousedown', x, y)
		await fire('mouseup', x, y)
		await fire('click', x, y)
	}
	const drag = async (
		from: { x: number; y: number },
		to: { x: number; y: number }
	) => {
		await fire('mousedown', from.x, from.y)
		await fire('mousemove', (from.x + to.x) / 2, (from.y + to.y) / 2)
		await fire('mousemove', to.x, to.y)
		await fire('mouseup', to.x, to.y)
		await fire('click', to.x, to.y)
	}
	const saved = (mutation: string) =>
		api.mutate.mock.calls.filter(([name]) => name === mutation)
	const sun = () => sunPositions[sunPositions.length - 1]

	it('fills the container when data arrives after the first render', async () => {
		api.result = { loading: true }
		await show()
		api.result = loaded
		await show()

		expect(canvas().width).toBe(CONTAINER_WIDTH)
	})

	it('keeps the hive selected after its rotation handle is dragged', async () => {
		await show()
		await press(300, 300)
		expect(toolbar().dataset.hive).toBe('1')

		await drag({ x: 300, y: 261 }, { x: 350, y: 300 })

		expect(toolbar().dataset.hive).toBe('1')
		expect(saved('updateHivePlacement').at(-1)[1].rotation).toBeCloseTo(90)
	})

	it('keeps the selection when a handle is pressed without dragging', async () => {
		await show()
		await press(300, 300)
		await press(300, 261)

		expect(toolbar().dataset.hive).toBe('1')
	})

	it('clears the selection on an empty place', async () => {
		await show()
		await press(300, 300)
		await press(450, 500)

		expect(toolbar().dataset.hive).toBe('')
	})

	it('saves the obstacle height and keeps the obstacle selected', async () => {
		await show()
		await press(600, 300)
		// The handle is 30 px below the circle, the height is twice the distance to its edge
		await drag({ x: 600, y: 370 }, { x: 600, y: 440 })

		expect(saved('updateApiaryObstacle').at(-1)[1].obstacle.objectHeight).toBe(
			200
		)
		expect(toolbar().dataset.obstacle).toBe('5')
	})

	it('saves the default height of a new obstacle', async () => {
		await show()
		await act(() => toolbar().click())
		await press(450, 500)

		expect(saved('addApiaryObstacle')[0][1].obstacle.objectHeight).toBe(150)
	})

	it('stops the sun where it was dropped', async () => {
		await show()
		await drag(sun(), { x: COMPASS.x, y: COMPASS.y + 55 })
		const dropped = sun()
		expect(dropped.y).toBeCloseTo(COMPASS.y + 55)

		await wait(500)
		expect(sun()).toEqual(dropped)

		// It must also stay when it was already stopped before the drag
		await drag(dropped, { x: COMPASS.x + 39, y: COMPASS.y + 39 })
		const moved = sun()
		await wait(500)
		expect(sun()).toEqual(moved)
	})

	it('starts and stops the sun with a click', async () => {
		await show()
		await press(sun().x, sun().y)
		const stopped = sun()
		await wait(500)
		expect(sun()).toEqual(stopped)

		await press(stopped.x, stopped.y)
		await wait(500)
		expect(sun()).not.toEqual(stopped)
	})
})

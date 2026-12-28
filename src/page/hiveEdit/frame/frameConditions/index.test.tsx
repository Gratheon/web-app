import { render } from 'preact'
import { act } from 'preact/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import FrameConditions from './index'

const { reexecuteQuery, dismiss, state } = vi.hoisted(() => ({
	reexecuteQuery: vi.fn(),
	dismiss: vi.fn(),
	state: { fileId: 501, query: {} as any },
}))

vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }))
vi.mock('dexie-react-hooks', () => ({
	useLiveQuery: () => ({ fileId: state.fileId }),
}))
vi.mock('@/models/frameSideFile', () => ({ getFrameSideFile: vi.fn() }))
vi.mock('@/api', () => ({
	gql: (parts: TemplateStringsArray) => parts.join(''),
	useMutation: () => [dismiss, {}],
	useQuery: () => state.query,
}))
vi.mock('@/shared/translate', () => ({
	default: ({ children }) => children,
}))
vi.mock('@/shared/messageError', () => ({
	default: ({ error }) => (error ? <p role="alert">{error.message}</p> : null),
}))

const moth = {
	type: 'waxMoth',
	probability: 0.9,
	detected: true,
	dismissed: false,
}
let container: HTMLDivElement
const show = () => render(<FrameConditions frameSideId={11} />, container)

describe('FrameConditions', () => {
	beforeEach(() => {
		reexecuteQuery.mockReset()
		state.fileId = 501
		state.query = { data: { frameConditions: null } }
		container = document.createElement('div')
		document.body.appendChild(container)
	})
	afterEach(() => {
		render(null, container)
		container.remove()
	})

	it('polls while the photo is being checked and then shows findings', () => {
		vi.useFakeTimers()
		try {
			state.query = {
				data: { frameConditions: null, isFrameConditionsCheckPending: true },
				reexecuteQuery,
			}
			act(show)
			expect(container.textContent).toBe('')
			act(() => {
				vi.advanceTimersByTime(5000)
			})
			expect(reexecuteQuery).toHaveBeenCalledTimes(1)

			state.query = {
				data: {
					frameConditions: [
						{ ...moth, probability: 0.93 },
						{ type: 'droneBrood', probability: 0.65, detected: true },
						{ type: 'spottyBrood', probability: 0.2, detected: false },
					],
					isFrameConditionsCheckPending: false,
				},
				reexecuteQuery,
			}
			act(show)
			expect(container.textContent).toContain('Wax moth')
			expect(container.textContent).toContain('Likely')
			expect(container.textContent).toContain('Possible')
			expect(container.textContent).not.toContain('Spotty brood pattern')

			act(() => {
				vi.advanceTimersByTime(20000)
			})
			expect(reexecuteQuery).toHaveBeenCalledTimes(1)
		} finally {
			vi.useRealTimers()
		}
	})

	it('asks once more when the check finished but the result was not read yet', () => {
		const respond = (isFrameConditionsCheckPending: boolean) => {
			state.query = {
				data: { frameConditions: null, isFrameConditionsCheckPending },
				reexecuteQuery,
			}
			act(show)
		}
		respond(true)
		expect(reexecuteQuery).not.toHaveBeenCalled()
		respond(false)
		expect(reexecuteQuery).toHaveBeenCalledTimes(1)
		respond(false)
		expect(reexecuteQuery).toHaveBeenCalledTimes(1)
	})

	it('stays hidden without polling for a photo that was never checked', () => {
		vi.useFakeTimers()
		try {
			state.query.reexecuteQuery = reexecuteQuery
			act(show)
			act(() => {
				vi.advanceTimersByTime(20000)
			})
			expect(container.textContent).toBe('')
			expect(reexecuteQuery).not.toHaveBeenCalled()
		} finally {
			vi.useRealTimers()
		}
	})

	it('dismisses a wrong finding and brings it back', async () => {
		state.query = { data: { frameConditions: [moth] } }
		dismiss.mockImplementation(async ({ dismissed }) => ({
			data: { dismissFrameCondition: [{ ...moth, dismissed }] },
		}))
		show()
		expect(container.textContent).toContain('Look for webbing')

		container.querySelector('button').click()
		await vi.waitFor(() => expect(container.textContent).toContain('Undo'))
		expect(container.textContent).not.toContain('Look for webbing')
		expect(dismiss).toHaveBeenCalledWith({
			frameSideId: 11,
			type: 'waxMoth',
			dismissed: true,
		})

		await vi.waitFor(() =>
			expect(container.querySelector('button').disabled).toBe(false)
		)
		container.querySelector('button').click()
		await vi.waitFor(() =>
			expect(container.textContent).toContain('Look for webbing')
		)
	})

	it('stays hidden when an earlier check found nothing', () => {
		state.query = {
			data: { frameConditions: [{ ...moth, detected: false }] },
		}
		show()
		expect(container.textContent).toBe('')
	})

	it('shows an error when dismissing fails', async () => {
		state.query = { data: { frameConditions: [moth] } }
		dismiss.mockResolvedValue({ error: new Error('Saving failed') })
		show()
		container.querySelector('button').click()
		await vi.waitFor(() =>
			expect(container.querySelector('[role=alert]')?.textContent).toBe(
				'Saving failed'
			)
		)
		expect(container.textContent).toContain('Wax moth')
	})

	it('stays hidden without a photo or backend support', () => {
		state.query = { data: null, degradedService: true }
		show()
		expect(container.textContent).toBe('')
		state.query = { data: { frameConditions: null } }
		state.fileId = 0
		show()
		expect(container.textContent).toBe('')
	})
})

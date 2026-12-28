import { render } from 'preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import FrameConditions from './index'

const { analyze, dismiss, state } = vi.hoisted(() => ({
	analyze: vi.fn(),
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
	useMutation: (query: string) => [
		query.includes('mutation dismiss') ? dismiss : analyze,
		{},
	],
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
		analyze.mockReset()
		state.fileId = 501
		state.query = { data: { frameConditions: null } }
		container = document.createElement('div')
		document.body.appendChild(container)
	})
	afterEach(() => {
		render(null, container)
		container.remove()
	})

	it('checks the photo only after a click and shows findings', async () => {
		analyze.mockResolvedValue({
			data: {
				analyzeFrameConditions: [
					{ ...moth, probability: 0.93 },
					{ type: 'droneBrood', probability: 0.65, detected: true },
					{ type: 'spottyBrood', probability: 0.2, detected: false },
				],
			},
		})
		show()
		expect(analyze).not.toHaveBeenCalled()

		container.querySelector('button').click()

		await vi.waitFor(() => expect(container.textContent).toContain('Wax moth'))
		expect(analyze).toHaveBeenCalledWith({ frameSideId: 11 })
		expect(container.textContent).toContain('Likely')
		expect(container.textContent).toContain('Possible')
		expect(container.textContent).not.toContain('Spotty brood pattern')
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

	it('confirms a check the user just ran when nothing is found', async () => {
		analyze.mockResolvedValue({
			data: { analyzeFrameConditions: [{ ...moth, detected: false }] },
		})
		show()
		container.querySelector('button').click()
		await vi.waitFor(() =>
			expect(container.textContent).toContain('AI found no wax moth')
		)
	})

	it('shows an error and allows to retry', async () => {
		analyze.mockResolvedValue({ error: new Error('Photo check failed') })
		show()
		container.querySelector('button').click()
		await vi.waitFor(() =>
			expect(container.querySelector('[role=alert]')?.textContent).toBe(
				'Photo check failed'
			)
		)
		expect(container.querySelector('button')).toBeTruthy()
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

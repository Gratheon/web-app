import { render } from 'preact'
import { act } from 'preact/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Effects depend on the data, so it must be the same object on every render
const files = vi.hoisted(() => ({
	data: { boxFiles: [{ file: { id: '1', url: 'board.jpg', resizes: [] } }] },
}))

vi.mock('@/api', () => ({
	gql: (parts: TemplateStringsArray) => parts.join(''),
	useQuery: () => files,
	useMutation: () => [vi.fn(), {}],
	useUploadMutation: () => [vi.fn(), {}],
	useSubscription: vi.fn(),
}))
vi.mock('dexie-react-hooks', () => ({
	useLiveQuery: () => ({ billingPlan: 'professional' }),
}))
vi.mock('@/models/user', () => ({ getUser: vi.fn() }))
vi.mock('@/shared/translate', () => ({
	default: ({ children }: { children: any }) => children,
	useTranslation: (text: string) => text,
}))

import BottomBox from './BottomBox'

describe('BottomBox', () => {
	const root = document.createElement('div')

	afterEach(() => {
		render(null, root)
		vi.restoreAllMocks()
	})

	it('does not draw the cell brush over the photo', async () => {
		const arc = vi.fn()
		const context = new Proxy({ arc } as Record<string, unknown>, {
			get: (target, key: string) => target[key] ?? (() => {}),
		})
		vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
			context as any
		)
		vi.spyOn(console, 'debug').mockReturnValue()
		await act(() => render(<BottomBox boxId="2" hiveId="5" />, root))

		await act(async () => {
			const canvas = root.querySelector('canvas')
			for (const type of ['mousemove', 'mousedown', 'mouseup']) {
				canvas.dispatchEvent(
					new MouseEvent(type, { clientX: 20, clientY: 20, bubbles: true })
				)
			}
			await new Promise((resolve) => setTimeout(resolve, 50))
		})

		expect(arc).not.toHaveBeenCalled()
	})
})

import { render } from 'preact'
import { act } from 'preact/test-utils'
import { describe, expect, it, vi } from 'vitest'

import { renderFrameSlots } from './FrameSlots'

vi.mock('react-router-dom', () => ({
	Link: ({ to, replace: _replace, ...props }: any) => (
		<a href={to} {...props} />
	),
}))
vi.mock('./boxFrame', () => ({ default: () => <i /> }))
vi.mock('./useFrameDragHandlers', () => ({ activeFrameDragPayload: null }))
vi.mock('@/shared/translate', () => ({ useTranslation: (key: string) => key }))

const frames = [
	{ id: 150, position: 1, leftId: 291, rightId: 292 },
	{ id: 151, position: 2, leftId: 293, rightId: 294 },
]

function show(displayMode: string, editable = true) {
	const container = document.createElement('div')
	const { framesDiv } = renderFrameSlots({
		apiaryId: 2,
		hiveId: 13,
		box: { id: 44, type: 'DEEP' },
		displayMode,
		editable,
		frames,
		queenCellFiles: {
			292: { fileId: '9', detectedQueenCups: [{ n: '10', c: 0.92 }] },
		},
		selectedFrameIds: [],
		slotRenderStartIndex: 0,
	} as any)
	act(() => render(<>{framesDiv}</>, container))
	return [...container.querySelectorAll('a')]
}

describe('queen cell badge', () => {
	it.each(['list', 'visual'])(
		'links to the side with the queen cell in %s mode',
		(displayMode) => {
			const badges = show(displayMode)
			expect(badges).toHaveLength(1)
			expect(badges[0].getAttribute('href')).toBe(
				'/apiaries/2/hives/13/box/44/frame/150/292'
			)
			expect(badges[0].title).toBe('Queen cell found on this photo (92%)')
		}
	)

	it('is hidden in read-only views', () => {
		expect(show('list', false)).toHaveLength(0)
	})
})

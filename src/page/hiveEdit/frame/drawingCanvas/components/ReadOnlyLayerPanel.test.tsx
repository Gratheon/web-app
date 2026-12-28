import { render } from 'preact'
import { act } from 'preact/test-utils'
import { describe, expect, it, vi } from 'vitest'

import ReadOnlyLayerPanel from './ReadOnlyLayerPanel'

vi.mock('@/shared/button', () => ({
	default: ({ children }: { children: any }) => <button>{children}</button>,
}))
vi.mock('@/shared/translate', () => ({
	default: ({ children }: { children: any }) => <>{children}</>,
}))

function renderPanel(detectedQueenCups?: any[]) {
	const container = document.createElement('div')
	act(() =>
		render(
			<ReadOnlyLayerPanel
				frameSideFile={{ isQueenCupsDetectionComplete: true }}
				detectedQueenCups={detectedQueenCups}
				showFrameCells
				setShowFrameCells={vi.fn()}
				showBees
				setBeeVisibility={vi.fn()}
				showDrones
				setDroneVisibility={vi.fn()}
				showQueenAnnotations
				setShowQueenAnnotations={vi.fn()}
				readOnlyQueenMarkersCount={0}
				showVarroa
				setShowVarroaVisibility={vi.fn()}
				layerToggleButtonStyle={{}}
			/>,
			container
		)
	)
	return container
}

describe('ReadOnlyLayerPanel queen cell notice', () => {
	it('shows the finding with the highest confidence', () => {
		const container = renderPanel([
			{ n: '10', c: 0.64 },
			{ n: '10', c: 0.82 },
		])

		expect(container.textContent).toContain(
			'Queen cell found on this photo (82%)'
		)
	})

	it.each([[[]], [undefined]])('shows nothing for %j', (cups) => {
		const container = renderPanel(cups)

		expect(container.textContent).toContain('Frame cells')
		expect(container.textContent).not.toContain('Queen cell found')
	})
})

import { render as renderPreact } from 'preact'
import { act } from 'preact/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import ChartContainer from './ChartContainer'

vi.mock('lightweight-charts-react-components', () => ({
	Chart: ({ children }: { children: any }) => (
		<div data-testid="chart">{children}</div>
	),
}))

vi.mock('@/shared/button', () => ({
	default: ({ children, onClick }: { children: any; onClick?: () => void }) => (
		<button onClick={onClick}>{children}</button>
	),
}))

vi.mock('@/shared/translate', () => ({
	default: ({ children }: { children: string }) => children,
}))

vi.mock('@/shared/chartHeading', () => ({
	default: ({ title }: { title: string }) => <h3>{title}</h3>,
}))

vi.mock('./AlertRulesPanel', () => ({
	default: () => null,
}))

describe('ChartContainer view toggle', () => {
	let container: HTMLDivElement

	beforeEach(() => {
		container = document.createElement('div')
		document.body.appendChild(container)
		class ResizeObserverMock {
			observe() {}
			unobserve() {}
			disconnect() {}
		}
		vi.stubGlobal('ResizeObserver', ResizeObserverMock)
	})

	afterEach(() => {
		renderPreact(null, container)
		container.remove()
		vi.unstubAllGlobals()
	})

	it('uses the shared compact view switch to toggle chart and table views', () => {
		renderPreact(
			<ChartContainer
				title="Weight"
				showTable
				tableData={[
					{ label: 'Hive 1', value: 32 },
					{ label: 'Hive 2', value: 28 },
				]}
			>
				<span>series</span>
			</ChartContainer>,
			container
		)

		const getSwitch = () => container.querySelector('[role="group"]')
		const getOption = (view: string) =>
			container.querySelector(`[data-view="${view}"]`) as HTMLButtonElement
		expect(getSwitch()).not.toBeNull()
		expect(getSwitch()?.className).toContain('compact')
		expect(getSwitch()?.getAttribute('aria-label')).toBe(
			'Switch between chart and table view'
		)
		expect(getOption('table').getAttribute('aria-pressed')).toBe('false')
		expect(container.querySelector('[data-testid="chart"]')).not.toBeNull()
		expect(container.querySelector('table')).toBeNull()

		act(() => {
			getOption('table').click()
		})

		expect(getOption('table').getAttribute('aria-pressed')).toBe('true')
		expect(container.querySelector('table')).not.toBeNull()
		expect(container.querySelector('[data-testid="chart"]')).toBeNull()

		act(() => {
			getOption('chart').click()
		})

		expect(getOption('table').getAttribute('aria-pressed')).toBe('false')
		expect(container.querySelector('[data-testid="chart"]')).not.toBeNull()
		expect(container.querySelector('table')).toBeNull()
	})
})

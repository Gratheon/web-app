import { render as renderPreact } from 'preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import ViewSwitch from './index'

const options = [
	{ value: 'list', label: 'List view', icon: <svg /> },
	{ value: 'table', label: 'Table view', icon: <svg /> },
]

describe('ViewSwitch', () => {
	let container: HTMLDivElement

	beforeEach(() => {
		container = document.createElement('div')
		document.body.appendChild(container)
	})

	afterEach(() => {
		renderPreact(null, container)
		container.remove()
	})

	const getOption = (value: string) =>
		container.querySelector(`[data-view="${value}"]`) as HTMLButtonElement

	it('renders a labelled option per view and marks the selected one', () => {
		renderPreact(
			<ViewSwitch
				value="list"
				options={options}
				onChange={vi.fn()}
				aria-label="View mode"
			/>,
			container
		)

		expect(
			container.querySelector('[role="group"]')?.getAttribute('aria-label')
		).toBe('View mode')
		expect(container.querySelectorAll('button svg')).toHaveLength(2)
		expect(getOption('list').getAttribute('aria-pressed')).toBe('true')
		expect(getOption('table').getAttribute('aria-pressed')).toBe('false')
		expect(getOption('table').getAttribute('aria-label')).toBe('Table view')
	})

	it('notifies only when another view is picked', () => {
		const onChange = vi.fn()
		renderPreact(
			<ViewSwitch value="list" options={options} onChange={onChange} />,
			container
		)

		getOption('list').click()
		expect(onChange).not.toHaveBeenCalled()

		getOption('table').click()
		expect(onChange).toHaveBeenCalledWith('table')
	})

	it('applies compact sizing when requested', () => {
		renderPreact(
			<ViewSwitch
				value="list"
				size="compact"
				options={options}
				onChange={vi.fn()}
			/>,
			container
		)

		expect(container.querySelector('[role="group"]')?.className).toContain(
			'compact'
		)
	})
})

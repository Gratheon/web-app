import { render as renderPreact } from 'preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('react-router-dom', () => ({
	Link: ({ children, to }: any) => <a href={to}>{children}</a>,
}))
vi.mock('@/shared/translate', () => ({
	default: ({ children }: any) => children,
}))
vi.mock('@/shared/hive', () => ({
	default: ({ boxes }: any) => (
		<i data-boxes={boxes.map((box: any) => box.type).join(',')} />
	),
}))

import HiveLink from './HiveLink'

describe('HiveLink', () => {
	let container: HTMLDivElement
	const show = (hive?: any) =>
		renderPreact(<HiveLink to="/hive" hiveId="13" hive={hive} />, container)

	beforeEach(() => {
		container = document.createElement('div')
	})
	afterEach(() => renderPreact(null, container))

	it('shows number, name and boxes from top to bottom', () => {
		show({
			hiveNumber: 2,
			family: { id: 1, name: 'Maya' },
			boxes: [
				{ type: 'BOTTOM', position: 0 },
				{ type: 'ROOF', position: 2 },
				{ type: 'DEEP', position: 1 },
			],
		})

		expect(container.textContent).toBe('#2 Maya')
		expect(
			container.querySelector('[data-boxes]')?.getAttribute('data-boxes')
		).toBe('ROOF,DEEP,BOTTOM')
	})

	it('falls back to the number when the hive has no name', () => {
		show({ hiveNumber: 2, family: null, boxes: [] })
		expect(container.textContent).toBe('Hive 2')
	})

	it('falls back to the id for an unknown hive', () => {
		show()
		expect(container.textContent).toBe('Hive 13')
	})
})

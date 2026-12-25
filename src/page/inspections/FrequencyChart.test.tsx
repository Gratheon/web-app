import { render as renderPreact } from 'preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/translate', () => ({
	default: ({ children }: any) => children,
}))

import FrequencyChart from './FrequencyChart'
import { averageInterval, countByMonth } from './history'

const toDays = (...days: string[]) => days.map((day) => ({ day, items: [] }))

describe('countByMonth', () => {
	it('counts inspection days in the last twelve calendar months', () => {
		const months = countByMonth(
			toDays('2026-12-25', '2026-06-21', '2026-06-02', '2025-12-28'),
			new Date(2026, 11, 31)
		)

		expect(months).toHaveLength(12)
		expect(months[0]).toEqual({ month: '2026-01', count: 0 })
		expect(months[5]).toEqual({ month: '2026-06', count: 2 })
		expect(months[11]).toEqual({ month: '2026-12', count: 1 })
	})
})

describe('averageInterval', () => {
	it('averages the gaps between inspection days', () => {
		expect(
			averageInterval(toDays('2026-06-21', '2026-06-11', '2026-06-01'))
		).toBe(10)
	})

	it('is unknown for a single inspection day', () => {
		expect(averageInterval(toDays('2026-06-21'))).toBeNull()
	})
})

describe('FrequencyChart', () => {
	let container: HTMLDivElement

	beforeEach(() => {
		vi.useFakeTimers({ now: new Date(2026, 11, 25) })
		container = document.createElement('div')
	})
	afterEach(() => {
		renderPreact(null, container)
		vi.useRealTimers()
	})

	it('is hidden until there are several inspection days', () => {
		renderPreact(<FrequencyChart days={toDays('2026-12-25')} />, container)
		expect(container.innerHTML).toBe('')
	})

	it('shows a bar for each month with inspections', () => {
		renderPreact(
			<FrequencyChart days={toDays('2026-12-25', '2026-06-21')} />,
			container
		)
		expect(container.querySelectorAll('li')).toHaveLength(12)
		expect(container.querySelectorAll('li div div')).toHaveLength(2)
		expect(container.textContent).toContain(
			'Average days between inspections: 187'
		)
	})
})

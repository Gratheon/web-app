import { render as renderPreact } from 'preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/translate', () => ({
	default: ({ children }: any) => children,
}))

import FrequencyChart from './FrequencyChart'
import { averageInterval, countByWeek } from './history'

const toDays = (...days: string[]) => days.map((day) => ({ day, items: [] }))

describe('countByWeek', () => {
	it('counts inspection days in the last 52 weeks, starting on Monday', () => {
		const weeks = countByWeek(
			// 21 December 2026 is a Monday
			toDays('2026-12-25', '2026-12-21', '2026-12-20', '2025-12-28'),
			new Date(2026, 11, 27)
		)

		expect(weeks).toHaveLength(52)
		expect(weeks[51].start).toEqual(new Date(2026, 11, 21))
		expect(weeks[51].end).toEqual(new Date(2026, 11, 27))
		expect(weeks[51].count).toBe(2)
		expect(weeks[50].count).toBe(1)
		expect(weeks[0].start).toEqual(new Date(2025, 11, 29))
		expect(weeks[0].count).toBe(0)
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

	it('shows a bar for each week with inspections', () => {
		renderPreact(
			<FrequencyChart days={toDays('2026-12-25', '2026-06-21')} />,
			container
		)
		expect(container.querySelectorAll('li')).toHaveLength(52)
		expect(container.querySelectorAll('li div')).toHaveLength(2)
		expect(container.textContent).toContain(
			'Average days between inspections: 187'
		)
	})
})

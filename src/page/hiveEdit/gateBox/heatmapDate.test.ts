import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { shiftDate } from './heatmapDate'

// January offsets prove that the TZ override really took effect.
const TIMEZONES: [string, number][] = [
	['Europe/Tallinn', -120],
	['UTC', 0],
	['America/New_York', 300],
]

// [name, day, next day]
const CONSECUTIVE_DAYS: [string, string, string][] = [
	['mid-month', '2026-07-10', '2026-07-11'],
	['month end', '2026-07-31', '2026-08-01'],
	['year end', '2026-12-31', '2027-01-01'],
	['February in a common year', '2026-02-28', '2026-03-01'],
	['February in a leap year', '2028-02-28', '2028-02-29'],
	['into EU DST start', '2026-03-28', '2026-03-29'],
	['out of EU DST start', '2026-03-29', '2026-03-30'],
	['into EU DST end', '2026-10-24', '2026-10-25'],
	['out of EU DST end', '2026-10-25', '2026-10-26'],
	['into US DST start', '2026-03-07', '2026-03-08'],
	['out of US DST start', '2026-03-08', '2026-03-09'],
	['into US DST end', '2026-10-31', '2026-11-01'],
	['out of US DST end', '2026-11-01', '2026-11-02'],
]

describe.each(TIMEZONES)('shiftDate in %s', (timezone, januaryOffset) => {
	beforeEach(() => {
		vi.stubEnv('TZ', timezone)
	})

	afterEach(() => {
		vi.unstubAllEnvs()
	})

	it('runs in the expected timezone', () => {
		expect(new Date('2026-01-15T12:00:00Z').getTimezoneOffset()).toBe(
			januaryOffset
		)
	})

	it.each(CONSECUTIVE_DAYS)('moves by one day: %s', (_name, day, nextDay) => {
		expect(shiftDate(day, 1)).toBe(nextDay)
		expect(shiftDate(nextDay, -1)).toBe(day)
	})

	it('returns an invalid date unchanged', () => {
		expect(shiftDate('not-a-date', 1)).toBe('not-a-date')
	})
})

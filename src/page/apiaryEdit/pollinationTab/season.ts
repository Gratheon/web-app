import type { MonthDay } from './crops'

const DAY_MS = 24 * 60 * 60 * 1000
// Any non-leap year works, bloom periods do not depend on the year
const SEASON_START = Date.UTC(2025, 3, 1)

/** Weeks from April 1 to the end of September */
export const LAST_WEEK = 26
const PEAK_WEEK = 11

export function weekToDate(week: number): Date {
	return new Date(SEASON_START + week * 7 * DAY_MS)
}

export function weekToMonthDay(week: number): MonthDay {
	return weekToDate(week).toISOString().slice(5, 10) as MonthDay
}

/** Current week, or mid-June outside of the season when nothing blooms */
export function getInitialWeek(now: Date): number {
	const today = Date.UTC(2025, now.getMonth(), now.getDate())
	const week = Math.floor((today - SEASON_START) / (7 * DAY_MS))
	return week >= 0 && week <= LAST_WEEK ? week : PEAK_WEEK
}

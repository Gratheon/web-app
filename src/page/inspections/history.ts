import { toDateInputValue } from '@/page/hiveEdit/hiveTopInfo/inspectionDates'

export type HistoryItem = {
	id: string
	date: string
	source: { sourceId?: string; hiveId?: string; apiaryId?: string }
}

export type InspectionDay = { day: string; items: HistoryItem[] }

/** Inspections of several hives made on one day are one visit to the apiary. */
export function groupByDay(items: HistoryItem[]): InspectionDay[] {
	const days = new Map<string, HistoryItem[]>()
	for (const item of items) {
		const day = toDateInputValue(new Date(item.date))
		days.set(day, [...(days.get(day) || []), item])
	}

	return [...days.entries()]
		.sort(([a], [b]) => b.localeCompare(a))
		.map(([day, dayItems]) => ({ day, items: dayItems }))
}

/** `start` is the Monday of the week, `end` is its Sunday. */
export type InspectionWeek = { start: Date; end: Date; count: number }

/**
 * Inspection days per week, oldest first, ending with the current week.
 * 52 weeks always fit into the year served by the API.
 */
export function countByWeek(
	days: InspectionDay[],
	today = new Date()
): InspectionWeek[] {
	const sinceMonday = (today.getDay() + 6) % 7
	const dayOf = (offset: number) =>
		new Date(
			today.getFullYear(),
			today.getMonth(),
			today.getDate() - sinceMonday + offset
		)

	return Array.from({ length: 52 }, (_, index) => {
		const start = dayOf((index - 51) * 7)
		const end = dayOf((index - 51) * 7 + 6)
		const [from, to] = [toDateInputValue(start), toDateInputValue(end)]
		return {
			start,
			end,
			count: days.filter(({ day }) => day >= from && day <= to).length,
		}
	})
}

/** Average number of days between consecutive inspection days, newest first. */
export function averageInterval(days: InspectionDay[]): number | null {
	if (days.length < 2) return null
	// Days are parsed as UTC, so daylight saving does not skew the difference
	const span = Date.parse(days[0].day) - Date.parse(days[days.length - 1].day)
	return Math.round(span / (24 * 60 * 60 * 1000) / (days.length - 1))
}

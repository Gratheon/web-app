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

export type InspectionMonth = { month: string; count: number }

/**
 * Inspection days per calendar month, oldest first, ending with the current one.
 * Twelve months, because the thirteenth one is only partly covered by the API.
 */
export function countByMonth(
	days: InspectionDay[],
	today = new Date()
): InspectionMonth[] {
	return Array.from({ length: 12 }, (_, index) => {
		const month = toDateInputValue(
			new Date(today.getFullYear(), today.getMonth() - 11 + index, 1)
		).slice(0, 7)
		return {
			month,
			count: days.filter(({ day }) => day.startsWith(month)).length,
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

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

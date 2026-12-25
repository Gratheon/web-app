import { calculateDailyBeeLoss } from '@/shared/charts/dailyBeeLoss'

const DAY_MS = 24 * 60 * 60 * 1000

export const COMPARISON_METRICS = [
	{
		key: 'beeCount',
		group: 'strength',
		digits: 0,
		better: 'high',
		minGap: 3000,
	},
	{
		key: 'beeCountPerWeek',
		group: 'strength',
		digits: 0,
		better: 'high',
		minGap: 1000,
	},
	{
		key: 'foragersPerDay',
		group: 'strength',
		digits: 0,
		better: 'high',
		minGap: 500,
	},
	{ key: 'weight', group: 'weight', digits: 1, better: 'high', minGap: 3 },
	{
		key: 'weightPerWeek',
		group: 'weight',
		digits: 1,
		better: 'high',
		minGap: 1,
	},
	{ key: 'mitesPer100', group: 'health', digits: 1, better: 'low', minGap: 1 },
	{ key: 'lostPercent', group: 'health', digits: 1, better: 'low', minGap: 5 },
	{ key: 'temperature', group: 'health', digits: 1, better: null, minGap: 2 },
	// How often a beekeeper works with a hive is not a property of the colony,
	// so these are never outliers
	{ key: 'inspections', group: 'care', digits: 0, better: null, minGap: null },
	{ key: 'treatments', group: 'care', digits: 0, better: null, minGap: null },
] as const

export type ComparisonMetric = (typeof COMPARISON_METRICS)[number]
export type MetricKey = ComparisonMetric['key']

export type ComparisonRow = {
	hiveId: string
	apiaryId?: string
	hiveNumber?: number
	queenName?: string
	race?: string
	queenYear?: string
	values: Record<MetricKey, number | null>
}

export type ComparisonHive = {
	id: string | number
	apiaryId?: string
	hiveNumber?: number
	family?: {
		name?: string
		race?: string
		added?: string
		treatments?: Array<{ hiveId: string; added: string }> | null
	} | null
}

type PopulationEntry = {
	date: Date
	population?: number | null
	varroaMiteCount?: number | null
	inspectionId?: string | null
}

type Point = { time: number; value: number }

type ComparisonInput = {
	hives: ComparisonHive[]
	populationByHive: Record<string, PopulationEntry[]>
	weightDataByHive: Record<string, any>
	temperatureDataByHive: Record<string, any>
	entranceDataByHive: Record<string, any>
	/** Undefined while loading or when the request failed */
	inspections?: Array<{ source: { hiveId?: string } }>
	timeFrom: string
	timeTo: string
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
const mean = (values: number[]) =>
	values.length ? sum(values) / values.length : null
const last = <T>(items: T[]): T | undefined => items[items.length - 1]

/**
 * Average change per week between the first and the last point. A rate, unlike
 * a total, is comparable between hives that have data for different periods.
 */
export function changePerWeek(points: Point[]): number | null {
	if (points.length < 2) return null
	const [first, latest] = [points[0], last(points)!]
	const days = (latest.time - first.time) / DAY_MS
	// Extrapolating a day or two to a week would only amplify noise
	if (days < 3) return null
	return ((latest.value - first.value) / days) * 7
}

function toPoints(metrics: Array<{ t: string; v: number | null }> = []) {
	return (metrics || [])
		.filter(({ v }) => v != null)
		.map(({ t, v }) => ({ time: Date.parse(t), value: v! }))
		.sort((a, b) => a.time - b.time)
}

/** Counts grow while frame photos are processed, so only the last one per inspection is final. */
function finalCounts(entries: PopulationEntry[], from: number, to: number) {
	const byInspection = new Map<string, PopulationEntry>()
	const sorted = entries
		.filter(({ date, population }) => {
			const time = date.getTime()
			return time >= from && time <= to && (population || 0) > 0
		})
		.sort((a, b) => a.date.getTime() - b.date.getTime())
	for (const entry of sorted) {
		byInspection.set(String(entry.inspectionId || entry.date.getTime()), entry)
	}
	return [...byInspection.values()].sort(
		(a, b) => a.date.getTime() - b.date.getTime()
	)
}

export function buildComparison(input: ComparisonInput): ComparisonRow[] {
	const from = Date.parse(input.timeFrom)
	const to = Date.parse(input.timeTo)

	return input.hives.map((hive) => {
		const hiveId = String(hive.id)
		const counts = finalCounts(input.populationByHive[hiveId] || [], from, to)
		const latestMites = last(counts.filter((e) => e.varroaMiteCount != null))
		const weight = toPoints(input.weightDataByHive[hiveId]?.data?.metrics)
		const temperature = toPoints(
			input.temperatureDataByHive[hiveId]?.data?.metrics
		)
		const flightDays = calculateDailyBeeLoss(
			input.entranceDataByHive[hiveId]?.data?.metrics,
			new Date(from),
			new Date(to)
		)
		const beesOut = sum(flightDays.map((day) => day.beesOut))
		const treatments = hive.family?.treatments

		return {
			hiveId,
			apiaryId: hive.apiaryId,
			hiveNumber: hive.hiveNumber,
			queenName: hive.family?.name || undefined,
			race: hive.family?.race || undefined,
			queenYear: hive.family?.added || undefined,
			values: {
				beeCount: last(counts)?.population ?? null,
				beeCountPerWeek: changePerWeek(
					counts.map((e) => ({ time: e.date.getTime(), value: e.population! }))
				),
				weight: last(weight)?.value ?? null,
				weightPerWeek: changePerWeek(weight),
				temperature: mean(temperature.map((point) => point.value)),
				foragersPerDay: mean(flightDays.map((day) => day.beesOut)),
				lostPercent: beesOut
					? (sum(flightDays.map((day) => day.loss)) / beesOut) * 100
					: null,
				mitesPer100: latestMites
					? (latestMites.varroaMiteCount! / latestMites.population!) * 100
					: null,
				inspections: input.inspections
					? input.inspections.filter(
							({ source }) => String(source.hiveId) === hiveId
						).length
					: null,
				treatments: treatments
					? treatments.filter(({ hiveId: treatedHiveId, added }) => {
							const time = Date.parse(added)
							// A queen brings along treatments from her previous hives
							return (
								String(treatedHiveId) === hiveId && time >= from && time <= to
							)
						}).length
					: null,
			},
		}
	})
}

export type MetricSummary = {
	average: number
	min: number
	max: number
	deviation: number
}

const valuesOf = (rows: ComparisonRow[], key: MetricKey) =>
	rows.map((row) => row.values[key]).filter((v): v is number => v !== null)

export function summarize(
	rows: ComparisonRow[],
	key: MetricKey
): MetricSummary | null {
	const values = valuesOf(rows, key)
	if (values.length < 2) return null
	const average = mean(values)!
	return {
		average,
		min: Math.min(...values),
		max: Math.max(...values),
		// Sample deviation: selected hives are a small sample
		deviation: Math.sqrt(
			sum(values.map((v) => (v - average) ** 2)) / (values.length - 1)
		),
	}
}

function median(values: number[]) {
	const sorted = [...values].sort((a, b) => a - b)
	const middle = Math.floor(sorted.length / 2)
	return sorted.length % 2
		? sorted[middle]
		: (sorted[middle - 1] + sorted[middle]) / 2
}

/** Whether a difference from the reference is good, or null when it is negligible. */
export function rateDifference(
	{ better, minGap }: ComparisonMetric,
	difference: number
): 'better' | 'worse' | null {
	if (!better || Math.abs(difference) < minGap!) return null
	return (better === 'high') === difference > 0 ? 'better' : 'worse'
}

export type Outlier = 'good' | 'attention'

/**
 * Hives that differ a lot from the others, by hive id.
 *
 * WHY: uses the median absolute deviation (modified z-score, Iglewicz & Hoaglin).
 * With a few hives, one extreme value inflates the standard deviation so much
 * that it hides itself: among 5 hives no value can be 2 deviations away.
 */
export function findOutliers(
	rows: ComparisonRow[],
	{ key, better, minGap }: ComparisonMetric
): Record<string, Outlier> {
	const values = valuesOf(rows, key)
	if (minGap === null || values.length < 5) return {}

	const center = median(values)
	const spread = median(values.map((v) => Math.abs(v - center)))
	const outliers: Record<string, Outlier> = {}

	for (const row of rows) {
		const value = row.values[key]
		if (value === null) continue
		const gap = value - center
		// Among nearly identical hives a negligible difference would stand out
		if (Math.abs(gap) < minGap) continue
		if (0.6745 * Math.abs(gap) <= 3.5 * spread) continue
		const isGood =
			(better === 'high' && gap > 0) || (better === 'low' && gap < 0)
		outliers[row.hiveId] = isGood ? 'good' : 'attention'
	}
	return outliers
}

export type Sort = { key: MetricKey; descending: boolean } | null

/** Hives without data are always last. */
export function sortRows(rows: ComparisonRow[], sort: Sort): ComparisonRow[] {
	if (!sort) return rows
	return [...rows].sort((a, b) => {
		const [x, y] = [a.values[sort.key], b.values[sort.key]]
		if (x === null || y === null) return Number(x === null) - Number(y === null)
		return sort.descending ? y - x : x - y
	})
}

export function toCSV(table: Array<Array<string | number | null>>): string {
	return table
		.map((cells) =>
			cells
				.map((cell) => {
					const text = String(cell ?? '')
					return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
				})
				.join(',')
		)
		.join('\n')
}

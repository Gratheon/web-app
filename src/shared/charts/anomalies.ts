export type AnomalyKind = 'SUDDEN_LOSS' | 'GRADUAL_LOSS' | 'GAIN' | 'TEMPORARY'

export type Anomaly = {
	id: string
	hiveId: string
	metricType: string
	kind: AnomalyKind
	startedAt: string
	changeValue: number
	feedback: string | null
}

export type AnomalyLog = { action: string; title: string; createdAt: string }

export type ExplainedAnomaly = Anomaly & { log: AnomalyLog | null }

const LOG_DISTANCE_MS = 12 * 60 * 60 * 1000

// Beekeeper actions that change the weight of a hive.
// Keep in sync with alerts src/models/anomalyRule.ts, which decides whether to send a message
const WEIGHT_CHANGING_ACTIONS = new Set([
	'STRUCTURE_ADD',
	'STRUCTURE_REMOVE',
	'STRUCTURE_MOVE',
	'STRUCTURE_CHANGE',
	'INSPECTION',
	'LOCATION_MOVE',
	'COLLAPSE',
	'LINEAGE',
])

/** Hive log entry that explains the anomaly, the closest one in time. */
export function findExplainingLog(
	anomaly: Anomaly,
	logs: AnomalyLog[]
): AnomalyLog | null {
	const distance = (log: AnomalyLog) =>
		Math.abs(Date.parse(log.createdAt) - Date.parse(anomaly.startedAt))

	return logs
		.filter(
			(log) =>
				WEIGHT_CHANGING_ACTIONS.has(log.action) &&
				distance(log) <= LOG_DISTANCE_MS
		)
		.reduce<AnomalyLog | null>(
			(best, log) => (!best || distance(log) < distance(best) ? log : best),
			null
		)
}

/** True for a loss that the beekeeper should look at. */
export function needsAttention({ kind, log, feedback }: ExplainedAnomaly) {
	return (
		(kind === 'SUDDEN_LOSS' || kind === 'GRADUAL_LOSS') && !log && !feedback
	)
}

/**
 * Markers for a series with one point per day.
 * @param data chart points sorted by time, in seconds
 */
export function buildAnomalyMarkers(
	anomalies: ExplainedAnomaly[],
	data: Array<{ time: number }>
) {
	return anomalies
		.flatMap((anomaly) => {
			const startedAt = Date.parse(anomaly.startedAt) / 1000
			const point = data.filter((item) => item.time <= startedAt).at(-1)
			// Without readings of that day there is no place on the line to put the marker
			if (!point || startedAt - point.time > 24 * 60 * 60) return []

			const isLoss = anomaly.changeValue < 0
			return [
				{
					time: point.time as any,
					position: isLoss ? ('aboveBar' as const) : ('belowBar' as const),
					shape: isLoss ? ('arrowDown' as const) : ('arrowUp' as const),
					color: needsAttention(anomaly) ? '#d32f2f' : '#9e9e9e',
				},
			]
		})
		.sort((a, b) => a.time - b.time)
}

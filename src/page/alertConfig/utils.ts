export function getChartTypeFromMetricType(
	metricType: string | null | undefined
): string | null {
	if (!metricType) return null

	const metricTypeMap: Record<string, string> = {
		WEIGHT: 'weight',
		ANOMALY: 'weight',
		TEMPERATURE: 'temperature',
		ENTRANCE_ACTIVITY: 'entrance',
		ENTRANCE_SPEED: 'entranceSpeed',
		ENTRANCE_DETECTED: 'entranceDetected',
		ENTRANCE_STATIONARY: 'entranceStationary',
		ENTRANCE_INTERACTIONS: 'entranceInteractions',
		ENTRANCE_DAILY_LOSS: 'entranceDailyLoss',
	}

	return metricTypeMap[metricType] || null
}

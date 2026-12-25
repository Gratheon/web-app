import {
	LineSeries,
	Markers,
	PriceLine,
} from 'lightweight-charts-react-components'
import { useMemo } from 'react'

import T, { useTranslation as t, usePlural } from '@/shared/translate'
import ChartContainer from './ChartContainer'
import { formatMetricData } from './formatters'
import { gql, useQuery } from '@/api'
import InfoIcon from '@/shared/infoIcon'
import { formatDateTimeByLocale } from '@/shared/dateLocale'
import { buildAnomalyMarkers } from './anomalies'
import { useAnomalies } from './useAnomalies'
import WeightAnomalies from './WeightAnomalies'

const ALERT_RULES_QUERY = gql`
	query alertRules($metricType: String!) {
		alertRules(metricType: $metricType) {
			id
			hiveId
			conditionType
			thresholdValue
			enabled
		}
	}
`

interface MultiHiveWeightChartProps {
	weightDataByHive: Record<
		string,
		{
			hiveName: string
			data: {
				code?: string
				message?: string
				metrics?: Array<{ t: string; v: number }>
			}
		}
	>
	chartRefs: React.MutableRefObject<any[]>
	syncCharts: (sourceChart: any) => void
	selectedApiaryId?: string | null
	anomaliesFrom: string
	anomaliesTo: string
	/** False on plans without telemetry, where the chart shows demo data */
	showAnomalies: boolean
}

export default function MultiHiveWeightChart({
	weightDataByHive,
	chartRefs,
	syncCharts,
	selectedApiaryId,
	anomaliesFrom,
	anomaliesTo,
	showAnomalies,
}: MultiHiveWeightChartProps) {
	const kgLabel = t('kg', 'Shortest label for the unit of weight in kilograms')
	const { data: alertRulesData } = useQuery(ALERT_RULES_QUERY, {
		variables: { metricType: 'WEIGHT' },
	})

	const {
		anomalies,
		isLoaded: anomaliesLoaded,
		refetch: refetchAnomalies,
	} = useAnomalies(
		Object.keys(weightDataByHive),
		anomaliesFrom,
		anomaliesTo,
		showAnomalies
	)

	const {
		seriesData,
		tableData,
		hasData,
		hives,
		timeFrom,
		timeTo,
		minValue,
		maxValue,
	} = useMemo(() => {
		const seriesData: Record<string, { data: any[]; hiveName: string }> = {}
		const tableData = []
		const hives = []
		let hasData = false
		let minValue = Infinity
		let maxValue = -Infinity
		let timeFrom = Infinity
		let timeTo = -Infinity

		Object.entries(weightDataByHive).forEach(([hiveId, { hiveName, data }]) => {
			hives.push({ id: hiveId, name: hiveName })

			if (!data || data.code || !data.metrics || data.metrics.length === 0)
				return

			const formattedData = formatMetricData(data.metrics)
			if (formattedData.length > 0) {
				seriesData[hiveId] = {
					data: formattedData,
					hiveName,
				}
				hasData = true

				formattedData.forEach((item) => {
					tableData.push({
						Hive: hiveName,
						Time: formatDateTimeByLocale(new Date(item.time * 1000), {
							dateStyle: 'medium',
							timeStyle: 'short',
						}),
						Weight: `${item.value} ${kgLabel}`,
					})
					minValue = Math.min(minValue, item.value)
					maxValue = Math.max(maxValue, item.value)
					timeFrom = Math.min(timeFrom, item.time)
					timeTo = Math.max(timeTo, item.time)
				})
			}
		})

		const padding = (maxValue - minValue) * 0.1
		return {
			seriesData,
			tableData,
			hasData,
			hives,
			timeFrom: timeFrom === Infinity ? undefined : timeFrom,
			timeTo: timeTo === -Infinity ? undefined : timeTo,
			minValue: minValue === Infinity ? 0 : Math.max(0, minValue - padding),
			maxValue: maxValue === -Infinity ? 100 : maxValue + padding,
		}
	}, [weightDataByHive, kgLabel])

	if (!hasData) {
		return (
			<div
				style={{
					padding: '16px',
					background: 'var(--surface-muted, #f9f9f9)',
					borderRadius: '8px',
					border: '1px solid var(--border-subtle, #e0e0e0)',
				}}
			>
				<p
					style={{
						margin: 0,
						color: 'var(--text-muted, #666)',
						display: 'flex',
						alignItems: 'center',
					}}
				>
					<span style={{ marginRight: '8px' }}>⚖️</span>
					<strong>
						<T>Weight data not available for selected hives.</T>
					</strong>
					<InfoIcon>
						<p style={{ margin: '0 0 8px 0' }}>
							<strong>
								<T>To start tracking hive weight:</T>
							</strong>
						</p>
						<ol style={{ margin: '0 0 12px 16px', paddingLeft: 0 }}>
							<li>
								<T>Set up IoT sensors to automatically report weight data</T>
							</li>
							<li>
								<T>Send data via our REST API</T>
							</li>
							<li>
								<T>View the documentation at</T>{' '}
								<a
									href="https://gratheon.com/docs/API/REST"
									target="_blank"
									rel="noopener noreferrer"
								>
									gratheon.com/docs/API/REST
								</a>
							</li>
						</ol>
						<p
							style={{
								margin: 0,
								fontSize: '13px',
								color: 'var(--text-secondary, #555)',
							}}
						>
							💡{' '}
							<em>
								<T>
									Tip: Regular weight monitoring helps detect swarming,
									starvation, and honey flow patterns.
								</T>
							</em>
						</p>
					</InfoIcon>
				</p>
			</div>
		)
	}

	const colors = ['#1976d2', '#d32f2f', '#388e3c', '#f57c00', '#7b1fa2']
	const hiveCount = Object.keys(seriesData).length
	const hiveLabel = usePlural(hiveCount, 'hive')

	return (
		<>
			<ChartContainer
				emoji="⚖️"
				title={t('Hive Weight Comparison')}
				value={`${hiveCount} ${hiveLabel}`}
				info={t('Compare weight across multiple hives')}
				chartRefs={chartRefs}
				syncCharts={syncCharts}
				showTable={true}
				tableData={tableData}
				chartOptions={{ height: 300 }}
				metricType="WEIGHT"
				metricLabel="hive weight"
				hives={hives}
				timeFrom={timeFrom}
				timeTo={timeTo}
				minValue={minValue}
				maxValue={maxValue}
				selectedApiaryId={selectedApiaryId}
			>
				{Object.entries(seriesData).map(
					([hiveId, { data, hiveName }], index) => {
						const color = colors[index % colors.length]
						const isFirstSeries = index === 0
						const alertRules = alertRulesData?.alertRules || []
						const relevantRules = alertRules.filter(
							(rule: any) =>
								rule.enabled &&
								(!rule.hiveId || hiveId === rule.hiveId) &&
								(rule.conditionType === 'ABOVE' ||
									rule.conditionType === 'BELOW')
						)

						return (
							<LineSeries
								key={hiveId}
								data={data}
								options={{
									color,
									lineWidth: 2,
									title: hiveName,
								}}
							>
								<Markers
									markers={buildAnomalyMarkers(
										anomalies.filter((item) => item.hiveId === hiveId),
										data
									)}
								/>
								{isFirstSeries &&
									relevantRules.map((rule: any) => (
										<PriceLine
											key={`threshold-${rule.id}`}
											price={rule.thresholdValue}
											options={{
												color: 'rgba(255, 82, 82, 0.8)',
												lineWidth: 2,
												lineStyle: 2,
												axisLabelVisible: true,
												title: `${rule.conditionType} ${rule.thresholdValue}${kgLabel}`,
											}}
										/>
									))}
							</LineSeries>
						)
					}
				)}
			</ChartContainer>
			{anomaliesLoaded && (
				<WeightAnomalies
					anomalies={anomalies}
					hiveNames={Object.fromEntries(
						hives.map(({ id, name }) => [id, name])
					)}
					selectedApiaryId={selectedApiaryId}
					onChange={refetchAnomalies}
				/>
			)}
		</>
	)
}

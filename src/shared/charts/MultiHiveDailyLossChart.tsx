import { LineSeries, PriceLine } from 'lightweight-charts-react-components'
import { useMemo } from 'react'

import { gql, useQuery } from '@/api'
import { formatDateTimeByLocale } from '@/shared/dateLocale'
import { usePlural, useTranslation as t } from '@/shared/translate'
import ChartContainer from './ChartContainer'
import { calculateDailyBeeLoss, type EntranceMovement } from './dailyBeeLoss'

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

const COLORS = ['#00c853', '#ff6f00', '#00acc1', '#e91e63', '#7e57c2']

interface MultiHiveDailyLossChartProps {
	entranceDataByHive: Record<
		string,
		{ hiveName: string; data: { metrics?: EntranceMovement[] } }
	>
	timeFrom: string
	timeTo: string
	chartRefs: React.MutableRefObject<any[]>
	syncCharts: (sourceChart: any) => void
	selectedApiaryId?: string | null
}

export default function MultiHiveDailyLossChart({
	entranceDataByHive,
	timeFrom,
	timeTo,
	chartRefs,
	syncCharts,
	selectedApiaryId,
}: MultiHiveDailyLossChartProps) {
	const { data: alertRulesData } = useQuery(ALERT_RULES_QUERY, {
		variables: { metricType: 'ENTRANCE_DAILY_LOSS' },
	})

	const { hives, series, tableData } = useMemo(() => {
		const hives = Object.entries(entranceDataByHive).map(
			([id, { hiveName }]) => ({ id, name: hiveName })
		)
		const series = Object.entries(entranceDataByHive)
			.map(([hiveId, { hiveName, data }]) => ({
				hiveId,
				hiveName,
				days: calculateDailyBeeLoss(
					data?.metrics,
					new Date(timeFrom),
					new Date(timeTo)
				),
			}))
			.filter(({ days }) => days.length > 0)
		const tableData: any[] = series.flatMap(({ hiveName, days }) =>
			days.map((day) => ({
				Hive: hiveName,
				// ISO date, because commas of localized dates would break CSV export
				Date: new Date(day.time * 1000).toLocaleDateString('sv-SE'),
				Out: day.beesOut,
				In: day.beesIn,
				Loss: day.loss,
			}))
		)
		return { hives, series, tableData }
	}, [entranceDataByHive, timeFrom, timeTo])

	const hiveLabel = usePlural(series.length, 'hive')
	const lastTime = Math.max(...series.map(({ days }) => days.at(-1)!.time))
	const lastDayLoss = series.reduce(
		(sum, { days }) =>
			sum + (days.at(-1)!.time === lastTime ? days.at(-1)!.loss : 0),
		0
	)
	const title = t('Daily Bee Loss')
	const info = t(
		'Bees that left the hive and did not return by the end of the day. This is an estimate: swarming, drifting to other hives, counting errors and camera downtime also affect it. The current day is not shown, because foragers are still outside. Alerts check the last finished day.'
	)

	if (series.length === 0) return null

	const thresholdRules = (alertRulesData?.alertRules || []).filter(
		(rule: any) =>
			rule.enabled &&
			(!rule.hiveId ||
				series.some(({ hiveId }) => hiveId === String(rule.hiveId))) &&
			(rule.conditionType === 'ABOVE' || rule.conditionType === 'BELOW')
	)
	const lastDate = formatDateTimeByLocale(new Date(lastTime * 1000), {
		dateStyle: 'medium',
	})

	return (
		<ChartContainer
			emoji="🥀"
			title={title}
			value={`${lastDate}: ${lastDayLoss} (${series.length} ${hiveLabel})`}
			info={info}
			chartRefs={chartRefs}
			syncCharts={syncCharts}
			showTable={true}
			tableData={tableData}
			metricType="ENTRANCE_DAILY_LOSS"
			metricLabel="daily bee loss"
			hives={hives}
			selectedApiaryId={selectedApiaryId}
		>
			{series.map(({ hiveId, hiveName, days }, index) => (
				<LineSeries
					key={hiveId}
					data={days.map(({ time, loss }) => ({ time, value: loss })) as any}
					options={{
						color: COLORS[index % COLORS.length],
						lineWidth: 2,
						title: hiveName,
						pointMarkersVisible: true,
						priceFormat: { type: 'price', precision: 0, minMove: 1 },
					}}
				>
					{index === 0 &&
						thresholdRules.map((rule: any) => (
							<PriceLine
								key={`threshold-${rule.id}`}
								price={rule.thresholdValue}
								options={{
									color: 'rgba(255, 82, 82, 0.8)',
									lineWidth: 2,
									lineStyle: 2,
									axisLabelVisible: true,
									title: `${rule.conditionType} ${rule.thresholdValue}`,
								}}
							/>
						))}
				</LineSeries>
			))}
		</ChartContainer>
	)
}

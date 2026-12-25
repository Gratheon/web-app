import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useSearchParams } from 'react-router-dom'

import { useQuery } from '@/api'
import { listInspections } from '@/models/inspections'
import { getUser } from '@/models/user'
import { isBillingTierLessThan } from '@/shared/billingTier'
import InfoIcon from '@/shared/infoIcon'
import Loader from '@/shared/loader'
import ErrorMsg from '@/shared/messageError'
import T from '@/shared/translate'

import { INSPECTION_HISTORY_QUERY } from '../inspections/queries'
import TimeRangeSelector from '../time/components/TimeRangeSelector'
import {
	buildMockTelemetryData,
	getTelemetryTimeWindow,
} from '../time/telemetry'
import { buildComparison } from './comparison'
import ComparisonTable from './ComparisonTable'
import HivePicker from './HivePicker'
import { COMPARE_HIVES_QUERY } from './queries'
import { loadSelection, resolveSelection, saveSelection } from './selection'
import styles from './styles.module.less'
import { useTelemetry } from './useTelemetry'

const DAY_MS = 24 * 60 * 60 * 1000
const PERIODS = [7, 30, 90, 180, 365]

/** Bee counts of inspections stored on this device, e.g. entered by hand. */
async function loadLocalCounts(hiveIds: string[]) {
	const counts: Record<string, any[]> = {}
	for (const id of hiveIds) {
		counts[id] = (await listInspections(+id)).flatMap((inspection) => {
			try {
				const population = JSON.parse(inspection.data || '{}')?.hive?.beeCount
				return population
					? [{ date: new Date(inspection.added), population }]
					: []
			} catch {
				return []
			}
		})
	}
	return counts
}

export default function ComparePage() {
	const [searchParams, setSearchParams] = useSearchParams()
	const user = useLiveQuery(() => getUser(), [], undefined)
	const isUserLoading = user === undefined
	const isPaywalled =
		!isUserLoading && isBillingTierLessThan(user?.billingPlan, 'professional')

	const period = Number(searchParams.get('days'))
	const days = PERIODS.includes(period) ? period : 90
	const window = useMemo(() => getTelemetryTimeWindow(days), [days])
	const { timeFrom, timeTo } = window

	const { data, loading, error, errorNetwork } = useQuery(COMPARE_HIVES_QUERY)
	const apiaries: any[] = useMemo(
		() =>
			(data?.apiaries || []).filter(Boolean).map((apiary) => ({
				...apiary,
				hives: (apiary.hives || []).filter((hive) => hive?.id != null),
			})),
		[data]
	)

	const savedIds = searchParams.get('hives') ?? loadSelection()
	const selectedIds = useMemo(
		() => resolveSelection(savedIds, apiaries),
		[savedIds, apiaries]
	)
	const selectedHives = useMemo(() => {
		const hives = new Map<string, any>(
			apiaries.flatMap((apiary) =>
				apiary.hives.map((hive) => [
					String(hive.id),
					{ ...hive, apiaryId: String(apiary.id), apiaryName: apiary.name },
				])
			)
		)
		return selectedIds.map((id) => hives.get(id))
	}, [apiaries, selectedIds])

	const setParam = (name: string, value: string | null) =>
		setSearchParams(
			(current) => {
				const next = new URLSearchParams(current)
				if (value === null) next.delete(name)
				else next.set(name, value)
				return next
			},
			{ replace: true }
		)
	const onSelect = (ids: string[]) => {
		saveSelection(ids)
		setParam('hives', ids.join(','))
	}

	const telemetry = useTelemetry(
		selectedIds,
		days,
		window,
		isUserLoading || isPaywalled
	)
	const inspectionInput = useMemo(
		() => ({
			from: timeFrom,
			// Inspections are saved with noon UTC, which for today may be ahead of now
			to: new Date(Date.parse(timeTo) + DAY_MS).toISOString(),
			sourceTypes: ['INSPECTION'],
		}),
		[timeFrom, timeTo]
	)
	const { data: inspectionHistory } = useQuery(INSPECTION_HISTORY_QUERY, {
		variables: { input: inspectionInput },
	})
	const localCounts = useLiveQuery(
		() => loadLocalCounts(selectedIds),
		[selectedIds],
		{}
	)

	const rows = useMemo(() => {
		const metrics = isPaywalled
			? buildMockTelemetryData(selectedHives, days) || {}
			: telemetry.data
		const byHive = (suffix: string) =>
			Object.fromEntries(
				selectedIds.map((id) => [id, { data: metrics[`hive_${id}_${suffix}`] }])
			)
		return buildComparison({
			hives: selectedHives,
			populationByHive: Object.fromEntries(
				selectedIds.map((id) => [
					id,
					[
						...((!isPaywalled && localCounts?.[id]) || []),
						...(metrics[`hive_${id}_population`]?.metrics || []).map(
							({ t, beeCount, varroaMiteCount, inspectionId }) => ({
								date: new Date(t),
								population: beeCount,
								varroaMiteCount,
								inspectionId,
							})
						),
					],
				])
			),
			weightDataByHive: byHive('weight'),
			temperatureDataByHive: byHive('temp'),
			entranceDataByHive: byHive('entrance'),
			inspections: inspectionHistory?.calendar?.items,
			timeFrom,
			timeTo,
		})
	}, [
		isPaywalled,
		selectedHives,
		selectedIds,
		days,
		telemetry.data,
		localCounts,
		inspectionHistory,
		timeFrom,
		timeTo,
	])

	return (
		<main className={styles.page}>
			<header className={styles.header}>
				<h1>
					<T>Colony comparison</T>
					<InfoIcon>
						<p>
							<T>
								Shows the latest bee count and weight in the selected time
								range, and averages for the rest. Temperature covers at most the
								last 7 days.
							</T>
						</p>
						<p>
							<T>
								Weight also changes when you add boxes, feed or harvest. Mites
								are counted on frame photos, so the real infestation is higher.
							</T>
						</p>
						<p>
							<T>
								Hives that differ a lot from the others are highlighted when at
								least 5 hives have data.
							</T>
						</p>
					</InfoIcon>
				</h1>
				<TimeRangeSelector
					value={days}
					onChange={(value) => setParam('days', String(value))}
				/>
			</header>

			<ErrorMsg error={error || errorNetwork} />
			{loading && !data && <Loader />}

			{data && (
				<>
					<HivePicker
						apiaries={apiaries}
						selectedIds={selectedIds}
						onChange={onSelect}
					/>
					{telemetry.failedIds.length > 0 && (
						<p className={styles.hint} role="alert">
							⚠{' '}
							<T>
								Sensor data of some hives could not be loaded. Reload the page
								to try again.
							</T>
						</p>
					)}
					{rows.length < 2 ? (
						<p className={styles.hint}>
							<T>Select at least two hives to compare them.</T>
						</p>
					) : (
						<ComparisonTable
							rows={rows}
							hives={selectedHives}
							loadingIds={telemetry.loadingIds}
							referenceId={searchParams.get('reference')}
							onReferenceChange={(id) => setParam('reference', id)}
							onRemove={(id) =>
								onSelect(selectedIds.filter((selected) => selected !== id))
							}
						/>
					)}
				</>
			)}
		</main>
	)
}

import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'

import { getUser } from '@/models/user'
import Button from '@/shared/button'
import { resolveLocale } from '@/shared/dateLocale'
import InfoIcon from '@/shared/infoIcon'
import {
	convertFromCelsius,
	getPreferredTemperatureUnit,
	temperatureUnitSymbol,
} from '@/shared/temperatureUnit'
import T, { useTranslation as t } from '@/shared/translate'

import {
	COMPARISON_METRICS,
	findOutliers,
	sortRows,
	summarize,
	toCSV,
	type ComparisonMetric,
	type ComparisonRow,
	type MetricKey,
	type MetricSummary,
	type Sort,
} from '../comparison'
import styles from './ColonyComparison.module.less'

const SUMMARY_ROWS: Array<{
	label: string
	values: Array<keyof MetricSummary>
}> = [
	{ label: 'Average', values: ['average'] },
	{ label: 'Range', values: ['min', 'max'] },
	{ label: 'Standard deviation', values: ['deviation'] },
]

/** An average of small counts, such as 1.5 treatments, is meaningless when rounded. */
const summaryDigits = (
	{ key, digits }: ComparisonMetric,
	name: keyof MetricSummary
) =>
	(key === 'inspections' || key === 'treatments') &&
	(name === 'average' || name === 'deviation')
		? 1
		: digits

export default function ColonyComparison({ rows }: { rows: ComparisonRow[] }) {
	const [sort, setSort] = useState<Sort>(null)
	const user = useLiveQuery(() => getUser(), [], null)
	const unit = getPreferredTemperatureUnit(user)

	const hiveLabel = t('Hive')
	const attentionLabel = t('Much worse or unusual compared to other hives')
	const goodLabel = t('Much better than other hives')
	const labels: Record<MetricKey, string> = {
		beeCount: t('Bees'),
		beeCountPerWeek: t('Bees per week'),
		weight: `${t('Weight')}, kg`,
		weightPerWeek: t('Weight change, kg per week'),
		temperature: `${t('Temperature')}, ${temperatureUnitSymbol(unit)}`,
		foragersPerDay: t('Flights per day'),
		lostPercent: t('Bees not returned, %'),
		mitesPer100: t('Varroa mites per 100 bees'),
		inspections: t('Inspections'),
		treatments: t('Treatments'),
	}

	const columns = useMemo(
		() =>
			COMPARISON_METRICS.filter(({ key }) =>
				rows.some((row) => row.values[key] !== null)
			).map((metric) => ({
				metric,
				summary: summarize(rows, metric.key),
				outliers: findOutliers(rows, metric),
			})),
		[rows]
	)
	const sortedRows = useMemo(() => sortRows(rows, sort), [rows, sort])

	const toDisplayed = (
		{ key }: ComparisonMetric,
		value: number,
		isDifference = false
	) => {
		if (key !== 'temperature' || unit === 'celsius') return value
		// A difference between temperatures has no 32° offset
		return isDifference ? value * 1.8 : convertFromCelsius(value, unit)!
	}
	const format = (
		metric: ComparisonMetric,
		value: number | null,
		{ isDifference = false, digits = metric.digits as number } = {}
	) =>
		value === null
			? '—'
			: new Intl.NumberFormat(resolveLocale(user?.locale), {
					minimumFractionDigits: digits,
					maximumFractionDigits: digits,
					signDisplay:
						metric.key.endsWith('PerWeek') && !isDifference
							? 'exceptZero'
							: 'auto',
				}).format(toDisplayed(metric, value, isDifference))

	const hiveName = (row: ComparisonRow) =>
		row.hiveNumber
			? `${hiveLabel} #${row.hiveNumber}`
			: `${hiveLabel} ${row.hiveId}`

	const queenLabel = t('Queen')
	const raceLabel = t('Race')
	const yearLabel = t('Year')
	const exportCSV = () => {
		const csv = toCSV([
			[
				hiveLabel,
				queenLabel,
				raceLabel,
				yearLabel,
				...columns.map(({ metric }) => labels[metric.key]),
			],
			...sortedRows.map((row) => [
				hiveName(row),
				row.queenName ?? null,
				row.race ?? null,
				row.queenYear ?? null,
				...columns.map(({ metric }) => {
					const value = row.values[metric.key]
					return value === null
						? null
						: Number(toDisplayed(metric, value).toFixed(metric.digits))
				}),
			]),
		])
		const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
		const link = document.createElement('a')
		link.href = url
		link.download = 'colony_comparison.csv'
		link.click()
		URL.revokeObjectURL(url)
	}

	const onSort = (key: MetricKey) =>
		setSort((current) => ({
			key,
			descending: current?.key === key ? !current.descending : true,
		}))

	return (
		<section className={styles.comparison}>
			<div className={styles.header}>
				<h3>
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
				</h3>
				{rows.length > 1 && (
					<Button size="small" onClick={exportCSV}>
						📥 <T>CSV</T>
					</Button>
				)}
			</div>

			{rows.length < 2 ? (
				<p className={styles.hint}>
					<T>Select at least two hives to compare them.</T>
				</p>
			) : (
				<div className={styles.scroll}>
					<table>
						<thead>
							<tr>
								<th scope="col">{hiveLabel}</th>
								{columns.map(({ metric: { key } }) => {
									const isSorted = sort?.key === key
									return (
										<th
											key={key}
											scope="col"
											aria-sort={
												!isSorted
													? 'none'
													: sort.descending
														? 'descending'
														: 'ascending'
											}
										>
											<button type="button" onClick={() => onSort(key)}>
												{labels[key]}
												<span aria-hidden="true">
													{isSorted ? (sort.descending ? ' ▼' : ' ▲') : ''}
												</span>
											</button>
										</th>
									)
								})}
							</tr>
						</thead>
						<tbody>
							{sortedRows.map((row) => (
								<tr key={row.hiveId}>
									<th scope="row">
										{row.apiaryId ? (
											<Link
												to={`/apiaries/${row.apiaryId}/hives/${row.hiveId}`}
											>
												{hiveName(row)}
											</Link>
										) : (
											hiveName(row)
										)}
										<small>
											{[row.queenName, row.race, row.queenYear]
												.filter(Boolean)
												.join(' · ')}
										</small>
									</th>
									{columns.map(({ metric, outliers }) => {
										const outlier = outliers[row.hiveId]
										const title =
											outlier &&
											(outlier === 'good' ? goodLabel : attentionLabel)
										return (
											<td
												key={metric.key}
												className={outlier && styles[outlier]}
												title={title}
											>
												{outlier && (
													<span role="img" aria-label={title}>
														{outlier === 'good' ? '★ ' : '⚠ '}
													</span>
												)}
												{format(metric, row.values[metric.key])}
											</td>
										)
									})}
								</tr>
							))}
						</tbody>
						<tfoot>
							{SUMMARY_ROWS.map(({ label, values }) => (
								<tr key={label}>
									<th scope="row">
										<T>{label}</T>
									</th>
									{columns.map(({ metric, summary }) => (
										<td key={metric.key}>
											{summary
												? values
														.map((name) =>
															format(metric, summary[name], {
																isDifference: name === 'deviation',
																digits: summaryDigits(metric, name),
															})
														)
														.join(' … ')
												: '—'}
										</td>
									))}
								</tr>
							))}
						</tfoot>
					</table>
				</div>
			)}
		</section>
	)
}

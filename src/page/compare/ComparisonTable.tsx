import { Fragment } from 'preact'
import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'

import { getUser } from '@/models/user'
import Button from '@/shared/button'
import { resolveLocale } from '@/shared/dateLocale'
import {
	convertFromCelsius,
	getPreferredTemperatureUnit,
	temperatureUnitSymbol,
} from '@/shared/temperatureUnit'
import T, { useTranslation as t } from '@/shared/translate'

import {
	COMPARISON_METRICS,
	findOutliers,
	rateDifference,
	sortRows,
	summarize,
	toCSV,
	type ComparisonMetric,
	type ComparisonRow,
	type MetricKey,
	type Sort,
} from './comparison'
import HivePicture from './HivePicture'
import styles from './styles.module.less'

type ComparisonTableProps = {
	rows: ComparisonRow[]
	/** Hives with boxes and apiary names, for column headers */
	hives: any[]
	loadingIds: string[]
	/** Hive that others are compared with, the average when missing */
	referenceId: string | null
	onReferenceChange: (hiveId: string | null) => void
	onRemove: (hiveId: string) => void
}

const RELATIVE: MetricKey[] = ['beeCount', 'foragersPerDay', 'weight']

export default function ComparisonTable({
	rows,
	hives,
	loadingIds,
	referenceId,
	onReferenceChange,
	onRemove,
}: ComparisonTableProps) {
	const [sort, setSort] = useState<Sort>(null)
	const user = useLiveQuery(() => getUser(), [], null)
	const unit = getPreferredTemperatureUnit(user)

	const hiveLabel = t('Hive')
	const averageLabel = t('Average')
	const removeLabel = t('Remove from comparison')
	const attentionLabel = t('Much worse or unusual compared to other hives')
	const goodLabel = t('Much better than other hives')
	const groupLabels = {
		strength: t('Colony strength'),
		weight: t('Weight'),
		health: t('Health'),
		care: t('Care'),
	}
	const labels: Record<MetricKey, string> = {
		beeCount: t('Bees'),
		beeCountPerWeek: t('Bees per week'),
		foragersPerDay: t('Flights per day'),
		weight: `${t('Weight')}, kg`,
		weightPerWeek: t('Weight change, kg per week'),
		mitesPer100: t('Varroa mites per 100 bees'),
		lostPercent: t('Bees not returned, %'),
		temperature: `${t('Temperature')}, ${temperatureUnitSymbol(unit)}`,
		inspections: t('Inspections'),
		treatments: t('Treatments'),
	}

	const hivesById = new Map(hives.map((hive) => [String(hive.id), hive]))
	const hasSeveralApiaries = new Set(rows.map((row) => row.apiaryId)).size > 1
	const reference = rows.find((row) => row.hiveId === referenceId)
	const columns = useMemo(() => {
		const sorted = sortRows(rows, sort)
		return reference
			? [reference, ...sorted.filter((row) => row !== reference)]
			: sorted
	}, [rows, sort, reference])

	const metrics = useMemo(
		() =>
			COMPARISON_METRICS.filter(({ key }) =>
				rows.some((row) => row.values[key] !== null)
			).map((metric) => ({
				metric,
				summary: summarize(rows, metric.key),
				outliers: findOutliers(rows, metric),
				largest: Math.max(
					...rows.map((row) => Math.abs(row.values[metric.key] || 0))
				),
			})),
		[rows]
	)
	const hiddenLabels = COMPARISON_METRICS.filter(
		({ key }) => !metrics.some(({ metric }) => metric.key === key)
	).map(({ key }) => labels[key])

	const toDisplayed = (
		{ key }: ComparisonMetric,
		value: number,
		isDifference = false
	) => {
		if (key !== 'temperature' || unit === 'celsius') return value
		// A difference between temperatures has no 32° offset
		return isDifference ? value * 1.8 : convertFromCelsius(value, unit)!
	}
	const formatNumber = (
		value: number,
		digits: number,
		hasSign: boolean,
		style: 'decimal' | 'percent' = 'decimal'
	) =>
		new Intl.NumberFormat(resolveLocale(user?.locale), {
			style,
			minimumFractionDigits: digits,
			maximumFractionDigits: digits,
			signDisplay: hasSign ? 'exceptZero' : 'auto',
		}).format(value)
	const isRate = ({ key }: ComparisonMetric) => key.endsWith('PerWeek')
	const format = (metric: ComparisonMetric, value: number | null) =>
		value === null
			? '—'
			: formatNumber(toDisplayed(metric, value), metric.digits, isRate(metric))
	// An average of small counts, such as 1.5 treatments, is meaningless when rounded
	const averageDigits = ({ group, digits }: ComparisonMetric) =>
		group === 'care' ? 1 : digits

	const formatDifference = (
		metric: ComparisonMetric,
		difference: number,
		base: number
	) =>
		RELATIVE.includes(metric.key) && base > 0
			? formatNumber(difference / base, 0, true, 'percent')
			: formatNumber(
					toDisplayed(metric, difference, true),
					reference ? metric.digits : averageDigits(metric),
					true
				)

	const hiveName = (row: ComparisonRow) =>
		row.hiveNumber
			? `${hiveLabel} #${row.hiveNumber}`
			: `${hiveLabel} ${row.hiveId}`

	const queenLabel = t('Queen')
	const raceLabel = t('Race')
	const yearLabel = t('Year')
	const apiaryLabel = t('Apiary')
	const exportCSV = () => {
		const csv = toCSV([
			[
				hiveLabel,
				apiaryLabel,
				queenLabel,
				raceLabel,
				yearLabel,
				...metrics.map(({ metric }) => labels[metric.key]),
			],
			...columns.map((row) => [
				hiveName(row),
				hivesById.get(row.hiveId)?.apiaryName ?? null,
				row.queenName ?? null,
				row.race ?? null,
				row.queenYear ?? null,
				...metrics.map(({ metric }) => {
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
			<div className={styles.toolbar}>
				<label>
					<T>Compare with</T>{' '}
					<select
						value={reference?.hiveId || ''}
						onChange={(event) =>
							onReferenceChange(
								(event.target as HTMLSelectElement).value || null
							)
						}
					>
						<option value="">{averageLabel}</option>
						{rows.map((row) => (
							<option key={row.hiveId} value={row.hiveId}>
								{[hiveName(row), row.queenName].filter(Boolean).join(' · ')}
							</option>
						))}
					</select>
				</label>
				<Button size="small" onClick={exportCSV}>
					📥 <T>CSV</T>
				</Button>
			</div>

			<div className={styles.scroll}>
				<table>
					<thead>
						<tr>
							<td />
							{!reference && (
								<th scope="col" className={styles.reference}>
									{averageLabel}
								</th>
							)}
							{columns.map((row) => {
								const hive = hivesById.get(row.hiveId)
								return (
									<th
										key={row.hiveId}
										scope="col"
										className={row === reference ? styles.reference : undefined}
									>
										<button
											type="button"
											className={styles.remove}
											title={removeLabel}
											aria-label={`${removeLabel}: ${hiveName(row)}`}
											onClick={() => onRemove(row.hiveId)}
										>
											×
										</button>
										<span className={styles.picture} aria-hidden="true">
											<HivePicture hive={hive} />
										</span>
										<Link to={`/apiaries/${row.apiaryId}/hives/${row.hiveId}`}>
											{hiveName(row)}
										</Link>
										<small>{row.queenName}</small>
										<small>
											{[row.race, row.queenYear].filter(Boolean).join(' · ')}
										</small>
										{hasSeveralApiaries && <small>{hive?.apiaryName}</small>}
									</th>
								)
							})}
						</tr>
					</thead>
					<tbody>
						{metrics.map(({ metric, summary, outliers, largest }, index) => {
							const { key, group } = metric
							const isSorted = sort?.key === key
							const base = reference
								? reference.values[key]
								: (summary?.average ?? null)
							return (
								<Fragment key={key}>
									{metrics[index - 1]?.metric.group !== group && (
										<tr className={styles.group}>
											<th
												scope="colgroup"
												colSpan={columns.length + (reference ? 1 : 2)}
											>
												<span>{groupLabels[group]}</span>
											</th>
										</tr>
									)}
									<tr>
										<th scope="row">
											<button
												type="button"
												aria-pressed={isSorted}
												onClick={() => onSort(key)}
											>
												{labels[key]}
												<span aria-hidden="true">
													{isSorted ? (sort.descending ? ' ▶' : ' ◀') : ''}
												</span>
											</button>
										</th>
										{!reference && (
											<td className={styles.reference}>
												{summary ? (
													<>
														{formatNumber(
															toDisplayed(metric, summary.average),
															averageDigits(metric),
															isRate(metric)
														)}
														<small>
															±
															{formatNumber(
																toDisplayed(metric, summary.deviation, true),
																averageDigits(metric),
																false
															)}
														</small>
													</>
												) : (
													'—'
												)}
											</td>
										)}
										{columns.map((row) => {
											const value = row.values[key]
											const outlier = outliers[row.hiveId]
											const title =
												outlier &&
												(outlier === 'good' ? goodLabel : attentionLabel)
											const difference =
												value === null || base === null || row === reference
													? null
													: value - base
											const rating =
												difference !== null &&
												rateDifference(metric, difference)
											const isLoading =
												value === null &&
												group !== 'care' &&
												loadingIds.includes(row.hiveId)
											return (
												<td
													key={row.hiveId}
													title={title}
													className={[
														row === reference && styles.reference,
														outlier && styles[outlier],
													]
														.filter(Boolean)
														.join(' ')}
												>
													{outlier && (
														<span role="img" aria-label={title}>
															{outlier === 'good' ? '★ ' : '⚠ '}
														</span>
													)}
													{isLoading ? '…' : format(metric, value)}
													{difference !== null && (
														<small className={rating ? styles[rating] : ''}>
															{formatDifference(metric, difference, base!)}
														</small>
													)}
													{/* Temperatures do not start at zero, so their bars would look equal */}
													{value !== null && key !== 'temperature' && (
														<span
															aria-hidden="true"
															className={`${styles.bar} ${value < 0 ? styles.negative : ''}`}
															style={{
																width: `calc((100% - 24px) * ${largest ? Math.abs(value) / largest : 0})`,
															}}
														/>
													)}
												</td>
											)
										})}
									</tr>
								</Fragment>
							)
						})}
					</tbody>
				</table>
			</div>
			{hiddenLabels.length > 0 && loadingIds.length === 0 && (
				<p className={styles.hint}>
					<T>No data for the selected hives:</T> {hiddenLabels.join(', ')}
				</p>
			)}
		</section>
	)
}

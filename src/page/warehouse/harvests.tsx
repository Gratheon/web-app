import { useState } from 'react'
import { Link } from 'react-router-dom'

import { useMutation, useQuery } from '@/api'
import TrashIcon from '@/icons/trashIcon'
import Button from '@/shared/button'
import ConfirmModal from '@/shared/confirmModal'
import { formatDateTimeByLocale } from '@/shared/dateLocale'
import { parseHoneyKg } from '@/shared/honeyWeight'
import Loader from '@/shared/loader'
import ErrorMsg from '@/shared/messageError'
import T, { useTranslation as t } from '@/shared/translate'

import {
	getHarvestsByHive,
	getHarvestTotals,
	getHarvestYear,
	getHarvestYears,
	type HoneyHarvest,
} from './harvests.helpers'
import {
	DELETE_HARVEST_MUTATION,
	HONEY_HARVESTS_QUERY,
	SET_HARVEST_WEIGHT_MUTATION,
} from './harvests.queries'
import styles from './harvests.module.less'

export default function HarvestsPage() {
	const { data, loading, error, errorNetwork, reexecuteQuery } =
		useQuery(HONEY_HARVESTS_QUERY)
	const [setWeight, { error: weightError }] = useMutation(
		SET_HARVEST_WEIGHT_MUTATION
	)
	const [deleteHarvest, { error: deleteError }] = useMutation(
		DELETE_HARVEST_MUTATION
	)
	const [selectedYear, setSelectedYear] = useState<string | null>(null)
	const [deletingId, setDeletingId] = useState<string | null>(null)
	const yearLabel = t('Year')

	const all: HoneyHarvest[] = data?.honeyHarvests || []
	const years = getHarvestYears(all)
	const year = years.includes(selectedYear) ? selectedYear : years[0]
	const harvests = all.filter((harvest) => getHarvestYear(harvest) === year)
	const totals = getHarvestTotals(harvests)
	const byHive = getHarvestsByHive(harvests)

	const reload = () => reexecuteQuery({ requestPolicy: 'network-only' })

	async function onWeightChange(id: string, honeyKg: number | null) {
		const result = await setWeight({ id, honeyKg })
		if (result.error) return false
		reload()
		return true
	}

	async function onDelete() {
		const id = deletingId
		setDeletingId(null)
		const result = await deleteHarvest({ id })
		if (!result.error) reload()
	}

	if (loading && !data) return <Loader />

	return (
		<div className={styles.page}>
			<header className={styles.header}>
				<h2>
					<T>Honey harvests</T>
				</h2>
				{years.length > 0 && (
					<select
						aria-label={yearLabel}
						value={year}
						onChange={(e) => setSelectedYear((e.target as any).value)}
					>
						{years.map((option) => (
							<option key={option} value={option}>
								{option}
							</option>
						))}
					</select>
				)}
			</header>
			<ErrorMsg error={error || errorNetwork || weightError || deleteError} />

			{data && all.length === 0 && (
				<p className={styles.empty}>
					<T>
						No harvests yet. Open a hive, select a section or frames with honey
						and press "Harvest honey".
					</T>
				</p>
			)}

			{harvests.length > 0 && (
				<>
					<dl className={styles.totals}>
						<div>
							<dt>
								<T>Honey</T>
							</dt>
							<dd>{totals.honeyKg} kg</dd>
						</div>
						<div>
							<dt>
								<T>Harvested frames</T>
							</dt>
							<dd>{totals.frameCount}</dd>
						</div>
						{totals.notWeighed > 0 && (
							<div>
								<dt>
									<T>Not weighed</T>
								</dt>
								<dd>{totals.notWeighed}</dd>
							</div>
						)}
					</dl>

					<div className={styles.tableWrap}>
						<table>
							<thead>
								<tr>
									<th>
										<T>Date</T>
									</th>
									<th>
										<T>Hive</T>
									</th>
									<th>
										<T>Frames</T>
									</th>
									<th>
										<T>Honey, kg</T>
									</th>
									<th />
								</tr>
							</thead>
							<tbody>
								{harvests.map((harvest) => (
									<HarvestRow
										key={harvest.id}
										harvest={harvest}
										onWeightChange={onWeightChange}
										onDelete={() => setDeletingId(harvest.id)}
									/>
								))}
							</tbody>
						</table>
					</div>

					{byHive.length > 1 && (
						<section>
							<h3>
								<T>Yield by hive</T>
							</h3>
							<div className={styles.tableWrap}>
								<table>
									<tbody>
										{byHive.map(({ hive, honeyKg, frameCount }) => (
											<tr key={hive.hiveId}>
												<td>
													<HiveLink harvest={hive} />
												</td>
												<td>
													{frameCount} <T>frames</T>
												</td>
												<td>{honeyKg} kg</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						</section>
					)}
				</>
			)}

			{deletingId && (
				<ConfirmModal
					message="Delete this harvest record? Frames will stay in the warehouse."
					confirmText="Delete"
					isDangerous
					onConfirm={onDelete}
					onCancel={() => setDeletingId(null)}
				/>
			)}
		</div>
	)
}

function HiveLink({ harvest }: { harvest: HoneyHarvest }) {
	const name = (
		<>
			<T>Hive</T> {harvest.hiveNumber ? `#${harvest.hiveNumber}` : ''}
		</>
	)
	return (
		<>
			{harvest.apiaryId ? (
				<Link to={`/apiaries/${harvest.apiaryId}/hives/${harvest.hiveId}`}>
					{name}
				</Link>
			) : (
				name
			)}
			{harvest.apiaryName && <small>{harvest.apiaryName}</small>}
		</>
	)
}

function HarvestRow({
	harvest,
	onWeightChange,
	onDelete,
}: {
	harvest: HoneyHarvest
	onWeightChange: (id: string, honeyKg: number | null) => Promise<boolean>
	onDelete: () => void
}) {
	const savedValue = String(harvest.honeyKg ?? '')
	// null means that the user is not editing, so the saved weight is shown
	const [draft, setDraft] = useState<string | null>(null)
	const [saving, setSaving] = useState(false)
	const weightLabel = t('Honey weight, kg')
	const notWeighedLabel = t('Not weighed')
	const deleteLabel = t('Delete harvest')
	const honeyKg = parseHoneyKg(draft ?? savedValue)

	async function save() {
		if (draft === null || honeyKg === undefined || saving) return
		if (honeyKg !== (harvest.honeyKg ?? null)) {
			setSaving(true)
			const saved = await onWeightChange(harvest.id, honeyKg)
			setSaving(false)
			// Keep the typed value after an error, so it can be sent again
			if (!saved) return
		}
		setDraft(null)
	}

	return (
		<tr>
			<td>
				{formatDateTimeByLocale(`${harvest.harvestedOn}T00:00:00Z`, {
					dateStyle: 'medium',
					timeZone: 'UTC',
				})}
			</td>
			<td>
				<HiveLink harvest={harvest} />
			</td>
			<td>{harvest.frameCount}</td>
			<td>
				<input
					inputMode="decimal"
					autoComplete="off"
					aria-label={weightLabel}
					aria-invalid={honeyKg === undefined}
					placeholder={notWeighedLabel}
					disabled={saving}
					value={draft ?? savedValue}
					onInput={(e) => setDraft((e.target as HTMLInputElement).value)}
					onBlur={save}
					onKeyDown={(e) => {
						if (e.key === 'Enter') save()
						if (e.key === 'Escape') setDraft(null)
					}}
				/>
			</td>
			<td>
				<Button
					size="small"
					iconOnly
					title={deleteLabel}
					aria-label={deleteLabel}
					onClick={onDelete}
				>
					<TrashIcon />
				</Button>
			</td>
		</tr>
	)
}

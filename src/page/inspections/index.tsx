import { useMemo } from 'react'
import { Link } from 'react-router-dom'

import { useQuery } from '@/api'
import { formatDateTimeByLocale } from '@/shared/dateLocale'
import Loader from '@/shared/loader'
import ErrorMsg from '@/shared/messageError'
import T from '@/shared/translate'

import FrequencyChart from './FrequencyChart'
import HiveLink from './HiveLink'
import { groupByDay } from './history'
import OpenInspectionCard from './OpenInspectionCard'
import { APIARIES_QUERY, INSPECTION_HISTORY_QUERY } from './queries'
import UnfinishedInspections from './UnfinishedInspections'
import styles from './styles.module.less'

const DAY_MS = 24 * 60 * 60 * 1000

export default function InspectionsPage() {
	const input = useMemo(
		() => ({
			// The calendar API serves at most one year back
			from: new Date(Date.now() - 365 * DAY_MS).toISOString(),
			to: new Date(Date.now() + DAY_MS).toISOString(),
			sourceTypes: ['INSPECTION'],
		}),
		[]
	)
	const { data: apiariesData, error: apiariesError } = useQuery(APIARIES_QUERY)
	const { data, loading, error, errorNetwork, reexecuteQuery } = useQuery(
		INSPECTION_HISTORY_QUERY,
		{ variables: { input } }
	)

	const days = useMemo(() => groupByDay(data?.calendar?.items || []), [data])
	const hivesById = useMemo(() => {
		const hives = new Map<string, any>()
		for (const apiary of apiariesData?.apiaries || []) {
			for (const hive of apiary.hives || []) {
				hives.set(String(hive.id), hive)
			}
		}
		return hives
	}, [apiariesData])

	const failure = error || errorNetwork || apiariesError

	return (
		<main className={styles.page}>
			<header className={styles.header}>
				<h1>
					<T>Inspections</T>
				</h1>
			</header>

			<nav className={styles.modes}>
				<Link to="/inspections/field" className={styles.mode}>
					<span className={styles.modeIcon} aria-hidden="true">
						🎙️
					</span>
					<strong>
						<T ctx="beehive inspection recorded while standing at the hive">
							Field inspection
						</T>
					</strong>
					<span>
						<T>
							At the hive: photograph frames one by one and talk, one voice note
							covers the whole hive. Works offline.
						</T>
					</span>
				</Link>
				<Link to="/inspections/photos" className={styles.mode}>
					<span className={styles.modeIcon} aria-hidden="true">
						🖼️
					</span>
					<strong>
						<T ctx="beehive inspection created later from already taken photos">
							Inspection from photos
						</T>
					</strong>
					<span>
						<T>
							Back home: upload photos of several hives at once and place them
							on frames.
						</T>
					</span>
				</Link>
			</nav>

			<ErrorMsg error={failure} />

			<FrequencyChart days={days} />

			<UnfinishedInspections hivesById={hivesById} />

			<OpenInspectionCard
				hivesById={hivesById}
				onCompleted={() => reexecuteQuery({ requestPolicy: 'network-only' })}
			/>

			{loading && !data && <Loader />}

			{!loading && !failure && days.length === 0 && (
				<p className={styles.hint}>
					<T>No inspections in the last year.</T>
				</p>
			)}

			{days.map(({ day, items }) => (
				<section key={day} className={styles.day}>
					<h2>
						{formatDateTimeByLocale(new Date(`${day}T00:00:00`), {
							dateStyle: 'long',
						})}
					</h2>
					<ul className={styles.hiveLinks}>
						{items.map(({ id, source }) => (
							<li key={id}>
								<HiveLink
									hiveId={source.hiveId!}
									hive={hivesById.get(String(source.hiveId))}
									to={`/apiaries/${source.apiaryId}/hives/${source.hiveId}/inspections/${source.sourceId}`}
								/>
							</li>
						))}
					</ul>
				</section>
			))}
		</main>
	)
}

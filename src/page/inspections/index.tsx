import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { useQuery } from '@/api'
import InspectionIcon from '@/icons/inspection'
import PlusIcon from '@/icons/plusIcon'
import Button from '@/shared/button'
import { formatDateTimeByLocale } from '@/shared/dateLocale'
import Loader from '@/shared/loader'
import ErrorMsg from '@/shared/messageError'
import T from '@/shared/translate'

import { groupByDay } from './history'
import OpenInspectionCard from './OpenInspectionCard'
import { APIARIES_QUERY, INSPECTION_HISTORY_QUERY } from './queries'
import styles from './styles.module.less'

const DAY_MS = 24 * 60 * 60 * 1000

export default function InspectionsPage() {
	const navigate = useNavigate()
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
	const hiveNumbers = useMemo(() => {
		const numbers = new Map<string, number>()
		for (const apiary of apiariesData?.apiaries || []) {
			for (const hive of apiary.hives || []) {
				numbers.set(String(hive.id), hive.hiveNumber)
			}
		}
		return numbers
	}, [apiariesData])

	const failure = error || errorNetwork || apiariesError

	return (
		<main className={styles.page}>
			<header className={styles.header}>
				<h1>
					<T>Inspections</T>
				</h1>
				<Button color="green" onClick={() => navigate('/inspections/new')}>
					<PlusIcon />{' '}
					<span>
						<T>New inspection</T>
					</span>
				</Button>
			</header>

			<ErrorMsg error={failure} />

			<OpenInspectionCard
				onCompleted={() => reexecuteQuery({ requestPolicy: 'network-only' })}
			/>

			{loading && !data && <Loader />}

			{!loading && !failure && days.length === 0 && (
				<p className={styles.hint}>
					<T>
						No inspections in the last year. Start a new one to upload frame
						photos of several hives at once.
					</T>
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
								<Link
									to={`/apiaries/${source.apiaryId}/hives/${source.hiveId}/inspections/${source.sourceId}`}
								>
									<InspectionIcon size={14} /> <T>Hive</T>{' '}
									{hiveNumbers.get(String(source.hiveId)) || source.hiveId}
								</Link>
							</li>
						))}
					</ul>
				</section>
			))}
		</main>
	)
}

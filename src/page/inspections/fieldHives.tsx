import { useLiveQuery } from 'dexie-react-hooks'

import { useQuery } from '@/api'
import {
	FieldInspection,
	listUnfinishedInspections,
} from '@/models/fieldInspection'
import { isEditable } from '@/models/hive'
import Loader from '@/shared/loader'
import ErrorMsg from '@/shared/messageError'
import T from '@/shared/translate'

import HiveLink from './HiveLink'
import { APIARIES_QUERY, HIVE_FRAMES_QUERY } from './queries'
import styles from './styles.module.less'

/** First step of a field inspection: the hive in front of the user. */
export default function FieldHivesPage() {
	const { data, loading, error, errorNetwork } = useQuery(APIARIES_QUERY)
	useQuery(HIVE_FRAMES_QUERY)
	const unfinished = useLiveQuery(
		listUnfinishedInspections,
		[],
		[] as FieldInspection[]
	)
	const apiaries = (data?.apiaries || [])
		.map((apiary: any) => ({
			...apiary,
			hives: (apiary.hives || []).filter(isEditable),
		}))
		.filter((apiary: any) => apiary.hives.length > 0)

	return (
		<main className={styles.page}>
			<header className={styles.header}>
				<h1>
					<T ctx="beehive inspection recorded while standing at the hive">
						Field inspection
					</T>
				</h1>
			</header>
			<p className={styles.hint}>
				<T>Choose the hive you are standing at.</T>
			</p>
			<ErrorMsg error={error || (!data && errorNetwork)} />
			{loading && !data && <Loader />}
			{data && apiaries.length === 0 && (
				<p className={styles.hint}>
					<T>You have no active hives yet.</T>
				</p>
			)}
			{apiaries.map((apiary: any) => (
				<section key={apiary.id} className={styles.day}>
					<h2>{apiary.name}</h2>
					<ul className={styles.hiveLinks}>
						{apiary.hives.map((hive: any) => (
							<li key={hive.id}>
								<HiveLink
									to={`/inspections/field/${apiary.id}/${hive.id}`}
									hiveId={hive.id}
									hive={hive}
								>
									{unfinished.some((item) => item.hiveId === +hive.id) && (
										<strong>
											<T>Continue inspection</T>
										</strong>
									)}
								</HiveLink>
							</li>
						))}
					</ul>
				</section>
			))}
		</main>
	)
}

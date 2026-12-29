import { useLiveQuery } from 'dexie-react-hooks'

import {
	FieldInspection,
	listUnfinishedInspections,
} from '@/models/fieldInspection'
import T from '@/shared/translate'

import HiveLink from './HiveLink'
import styles from './styles.module.less'

/** Inspections recorded at the hive that are still only on this device. */
export default function UnfinishedInspections({
	hivesById,
}: {
	hivesById: Map<string, any>
}) {
	const inspections = useLiveQuery(
		listUnfinishedInspections,
		[],
		[] as FieldInspection[]
	)
	if (inspections.length === 0) return null

	return (
		<section className={styles.card}>
			<h2>
				<T>Unfinished field inspections on this device</T>
			</h2>
			<ul className={styles.hiveLinks}>
				{inspections.map(({ apiaryId, hiveId, hiveNumber }) => (
					<li key={hiveId}>
						<HiveLink
							to={`/inspections/field/${apiaryId}/${hiveId}`}
							hiveId={hiveId}
							hiveNumber={hiveNumber}
							hive={hivesById.get(String(hiveId))}
						/>
					</li>
				))}
			</ul>
		</section>
	)
}

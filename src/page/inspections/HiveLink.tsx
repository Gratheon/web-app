import type { ComponentChildren } from 'preact'
import { Link } from 'react-router-dom'

import HivePlaceholderIcon from '@/icons/hive'
import { getHiveFamilies } from '@/page/apiaryList/hivePresentation'
import HiveIcon from '@/shared/hive'
import T from '@/shared/translate'

import styles from './styles.module.less'

type HiveLinkProps = {
	to: string
	hiveId: number | string
	hiveNumber?: number
	/** Missing while loading, and for hives that were deleted since */
	hive?: any
	children?: ComponentChildren
}

export default function HiveLink({
	to,
	hiveId,
	hiveNumber,
	hive,
	children,
}: HiveLinkProps) {
	const number = hive?.hiveNumber || hiveNumber
	// A hive has no name of its own, it is called after its queen
	const name = hive && getHiveFamilies(hive)[0]?.name
	// HiveIcon draws boxes in array order, from the top one down
	const boxes = [...(hive?.boxes || [])].sort(
		(a, b) => Number(b.position || 0) - Number(a.position || 0)
	)

	return (
		<Link to={to} className={styles.hiveLink}>
			<span className={styles.hiveIcon} aria-hidden="true">
				{boxes.length > 0 ? (
					<HiveIcon boxes={boxes} size={48} hiveType={hive.hiveType} />
				) : (
					<HivePlaceholderIcon size={32} />
				)}
			</span>
			<span className={styles.hiveName}>
				{name ? (
					<>
						{number && <span className={styles.hiveNumber}>#{number}</span>}{' '}
						{name}
					</>
				) : (
					<>
						<T>Hive</T> {number || hiveId}
					</>
				)}
			</span>
			{children}
		</Link>
	)
}

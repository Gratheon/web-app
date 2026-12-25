import { Link } from 'react-router-dom'

import { useQuery } from '@/api'
import HoneyIcon from '@/icons/honeyIcon'
import T from '@/shared/translate'

import {
	getHarvestTotals,
	getHarvestYear,
	getHarvestYears,
	type HoneyHarvest,
} from './harvests.helpers'
import { HONEY_HARVESTS_QUERY } from './harvests.queries'
import styles from './harvests.module.less'

/** Yield of the latest season on top of the warehouse page. */
export default function HarvestSummary() {
	const { data } = useQuery(HONEY_HARVESTS_QUERY)
	const harvests: HoneyHarvest[] = data?.honeyHarvests || []
	const year = getHarvestYears(harvests)[0]
	const totals = getHarvestTotals(
		harvests.filter((harvest) => getHarvestYear(harvest) === year)
	)

	return (
		<Link className={styles.summary} to="/warehouse/harvests">
			<HoneyIcon size={20} />
			<strong>
				<T>Honey harvests</T>
			</strong>
			{year && (
				<span>
					{year}: {totals.honeyKg} kg, <T>frames</T>: {totals.frameCount}
				</span>
			)}
			{totals.notWeighed > 0 && (
				<span className={styles.badge}>
					<T>Not weighed</T>: {totals.notWeighed}
				</span>
			)}
		</Link>
	)
}

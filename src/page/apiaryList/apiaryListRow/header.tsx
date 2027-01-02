import Button from '../../../shared/button'
import ViewSwitch from '../../../shared/viewSwitch'
import T from '../../../shared/translate'
import HiveIcon from '../../../icons/hive.tsx'
import Link from '../../../shared/link'
import ListIcon from '../../../icons/listIcon.tsx'
import TableIcon from '../../../icons/tableIcon.tsx'
import StaticTreeIcon from '../../../icons/staticTreeIcon.tsx'
import MobileTruckIcon from '../../../icons/mobileTruckIcon.tsx'

import styles from './index.module.less'

export default function ApiaryListRowHeader({
	apiary,
	apiaryHives,
	effectiveListType,
	isMobileApiary,
	isMobileLayout,
	onListTypeChange,
}) {
	return (
		<div className={styles.apiaryHead}>
			<h2>
				<span
					className={styles.apiaryTypeIcon}
					title={isMobileApiary ? 'Mobile apiary' : 'Static apiary'}
				>
					{isMobileApiary ? <MobileTruckIcon /> : <StaticTreeIcon />}
				</span>
				<Link href={`/apiaries/${apiary.id}`}>
					{apiary.name ? apiary.name : '...'}
				</Link>
			</h2>

			<div className={styles.buttons}>
				{!isMobileLayout && apiaryHives.length > 0 && (
					<ViewSwitch
						className={styles.viewModeToggle}
						value={effectiveListType}
						onChange={onListTypeChange}
						options={[
							{
								value: 'list',
								label: 'List view',
								icon: <ListIcon size={16} />,
							},
							{
								value: 'table',
								label: 'Table view',
								icon: <TableIcon size={16} />,
							},
						]}
						aria-label="Switch between list and table view"
					/>
				)}

				<Button
					href={`/apiaries/${apiary.id}/hives/add`}
					color={apiaryHives.length == 0 ? 'green' : 'white'}
					className={styles.addHiveButton}
				>
					<HiveIcon />
					<span className={styles.addHiveButtonLabel}>
						<T ctx="button to add beehive">Add hive</T>
					</span>
				</Button>
			</div>
		</div>
	)
}

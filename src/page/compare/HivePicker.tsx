import T, { useTranslation as t } from '@/shared/translate'

import HivePicture from './HivePicture'
import { MAX_HIVES } from './selection'
import styles from './styles.module.less'

type HivePickerProps = {
	apiaries: any[]
	selectedIds: string[]
	onChange: (ids: string[]) => void
}

export default function HivePicker({
	apiaries,
	selectedIds,
	onChange,
}: HivePickerProps) {
	const hiveLabel = t('Hive')
	const apiaryLabel = t('Apiary')
	const isFull = selectedIds.length >= MAX_HIVES

	const toggle = (id: string) =>
		onChange(
			selectedIds.includes(id)
				? selectedIds.filter((selected) => selected !== id)
				: [...selectedIds, id]
		)

	return (
		<div className={styles.picker}>
			{apiaries
				.filter((apiary) => apiary.hives.length > 0)
				.map((apiary) => {
					const ids: string[] = apiary.hives.map((hive) => String(hive.id))
					const others = selectedIds.filter((id) => !ids.includes(id))
					const isAllSelected = ids.every((id) => selectedIds.includes(id))
					return (
						<fieldset key={apiary.id} className={styles.apiary}>
							<legend>
								{apiary.name || `${apiaryLabel} ${apiary.id}`}
								<button
									type="button"
									disabled={!isAllSelected && isFull}
									onClick={() =>
										onChange(
											isAllSelected
												? others
												: [...new Set([...selectedIds, ...ids])].slice(
														0,
														MAX_HIVES
													)
										)
									}
								>
									{isAllSelected ? <T>Clear</T> : <T>Select all</T>}
								</button>
							</legend>
							{apiary.hives.map((hive) => {
								const id = String(hive.id)
								const isSelected = selectedIds.includes(id)
								return (
									<label
										key={id}
										className={`${styles.hive} ${isSelected ? styles.selected : ''}`}
									>
										<input
											type="checkbox"
											checked={isSelected}
											disabled={!isSelected && isFull}
											onChange={() => toggle(id)}
										/>
										<span className={styles.picture} aria-hidden="true">
											<HivePicture hive={hive} />
										</span>
										<span className={styles.hiveName}>
											{hive.hiveNumber
												? `#${hive.hiveNumber}`
												: `${hiveLabel} ${id}`}
											<small>{hive.family?.name}</small>
										</span>
									</label>
								)
							})}
						</fieldset>
					)
				})}
			{isFull && (
				<p className={styles.hint}>
					<T>The maximum number of hives is selected.</T>
				</p>
			)}
		</div>
	)
}

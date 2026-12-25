import { formatDateTimeByLocale } from '@/shared/dateLocale'
import T from '@/shared/translate'

import { averageInterval, countByMonth, type InspectionDay } from './history'
import styles from './styles.module.less'

const MAX_BAR_HEIGHT = 44

/** Shows how often inspections are made. A single inspection has no frequency. */
export default function FrequencyChart({ days }: { days: InspectionDay[] }) {
	const interval = averageInterval(days)
	if (interval === null) return null

	const months = countByMonth(days)
	const max = Math.max(1, ...months.map(({ count }) => count))

	return (
		<figure className={styles.frequency}>
			<figcaption>
				<strong>
					<T>Inspection days per month</T>
				</strong>
				<span className={styles.hint}>
					<T>Average days between inspections</T>: {interval}
				</span>
			</figcaption>
			<ol className={styles.months}>
				{months.map(({ month, count }) => {
					const date = new Date(`${month}-01T00:00:00`)
					return (
						<li
							key={month}
							title={formatDateTimeByLocale(date, {
								month: 'long',
								year: 'numeric',
							})}
						>
							<div className={styles.monthTrack}>
								{count > 0 && (
									<>
										<span>{count}</span>
										<div
											className={styles.monthBar}
											style={{ height: `${(count / max) * MAX_BAR_HEIGHT}px` }}
										/>
									</>
								)}
							</div>
							<span className={styles.monthName}>
								{formatDateTimeByLocale(date, { month: 'short' })}
							</span>
						</li>
					)
				})}
			</ol>
		</figure>
	)
}

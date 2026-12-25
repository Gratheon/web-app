import { formatDateTimeByLocale } from '@/shared/dateLocale'
import T from '@/shared/translate'

import { averageInterval, countByWeek, type InspectionDay } from './history'
import styles from './styles.module.less'

const MAX_BAR_HEIGHT = 44
const MONTH_LABEL_WEEKS = 4

const formatDay = (date: Date) =>
	formatDateTimeByLocale(date, { dateStyle: 'medium' })

/** Shows how often inspections are made. A single inspection has no frequency. */
export default function FrequencyChart({ days }: { days: InspectionDay[] }) {
	const interval = averageInterval(days)
	if (interval === null) return null

	const weeks = countByWeek(days)
	const max = Math.max(1, ...weeks.map(({ count }) => count))

	return (
		<figure className={styles.frequency}>
			<figcaption>
				<strong>
					<T>Inspection days per week</T>
				</strong>
				<span className={styles.hint}>
					<T>Average days between inspections</T>: {interval}
				</span>
			</figcaption>
			<ol className={styles.weeks}>
				{weeks.map(({ start, end, count }) => (
					<li
						key={start.getTime()}
						title={`${formatDay(start)} – ${formatDay(end)}`}
					>
						{count > 0 && (
							<>
								<span>{count}</span>
								<div
									className={styles.weekBar}
									style={{ height: `${(count / max) * MAX_BAR_HEIGHT}px` }}
								/>
							</>
						)}
					</li>
				))}
			</ol>
			<div className={styles.months}>
				{weeks.map(({ start }, index) => {
					// A month is labelled at its first Monday
					if (start.getDate() > 7) return null
					// Keeps the label of a month that has just begun inside the chart
					const column =
						Math.min(index, weeks.length - MONTH_LABEL_WEEKS) + 1
					return (
						<span
							key={start.getTime()}
							style={{
								gridRow: 1,
								gridColumn: `${column} / span ${MONTH_LABEL_WEEKS}`,
							}}
						>
							{formatDateTimeByLocale(start, { month: 'short' })}
						</span>
					)
				})}
			</div>
		</figure>
	)
}

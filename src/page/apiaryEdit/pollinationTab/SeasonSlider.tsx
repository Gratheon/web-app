import { useTranslation } from '@/shared/translate'

import { getMonthTicks, LAST_WEEK, weekToDate } from './season'
import styles from './SeasonSlider.module.less'

const MONTH_TICKS = getMonthTicks()

type SeasonSliderProps = {
	week: number
	valueText: string
	onChange: (week: number) => void
}

export default function SeasonSlider({
	week,
	valueText,
	onChange,
}: SeasonSliderProps) {
	const label = useTranslation('Week')

	return (
		<div
			className={styles.slider}
			style={{ '--position': week / LAST_WEEK } as Record<string, number>}
		>
			<div className={styles.months} aria-hidden="true">
				{MONTH_TICKS.map(({ week: tickWeek, date }) => (
					<span
						key={tickWeek}
						className={styles.month}
						style={
							{ '--position': tickWeek / LAST_WEEK } as Record<string, number>
						}
					>
						{date.toLocaleDateString(undefined, {
							month: 'short',
							timeZone: 'UTC',
						})}
					</span>
				))}
			</div>
			<input
				type="range"
				min={0}
				max={LAST_WEEK}
				value={week}
				aria-label={label}
				aria-valuetext={valueText}
				onInput={(e) => onChange(+(e.target as HTMLInputElement).value)}
			/>
		</div>
	)
}

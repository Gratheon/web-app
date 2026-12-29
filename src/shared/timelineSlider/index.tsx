import styles from './style.module.less'

export type MonthTick = { value: number; date: Date }

type TimelineSliderProps = {
	value: number
	max: number
	months: MonthTick[]
	label: string
	valueText: string
	onChange: (value: number) => void
}

export default function TimelineSlider({
	value,
	max,
	months,
	label,
	valueText,
	onChange,
}: TimelineSliderProps) {
	const getPosition = (at: number) =>
		({ '--position': max > 0 ? at / max : 0 }) as Record<string, number>

	return (
		<div className={styles.slider} style={getPosition(value)}>
			<div className={styles.months} aria-hidden="true">
				{months.map((month) => (
					<span
						key={month.value}
						className={styles.month}
						style={getPosition(month.value)}
					>
						{month.date.toLocaleDateString(undefined, {
							month: 'short',
							timeZone: 'UTC',
						})}
					</span>
				))}
			</div>
			<input
				type="range"
				min={0}
				max={max}
				value={value}
				aria-label={label}
				aria-valuetext={valueText}
				onInput={(e) => onChange(+(e.target as HTMLInputElement).value)}
			/>
		</div>
	)
}

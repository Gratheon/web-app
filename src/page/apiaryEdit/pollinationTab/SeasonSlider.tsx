import TimelineSlider from '@/shared/timelineSlider'
import { useTranslation } from '@/shared/translate'

import { getMonthTicks, LAST_WEEK } from './season'

const MONTH_TICKS = getMonthTicks().map(({ week, date }) => ({
	value: week,
	date,
}))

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
	return (
		<TimelineSlider
			value={week}
			max={LAST_WEEK}
			months={MONTH_TICKS}
			label={useTranslation('Week')}
			valueText={valueText}
			onChange={onChange}
		/>
	)
}

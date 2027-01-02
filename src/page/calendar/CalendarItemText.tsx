import T from '@/shared/translate'
import { queenName, queenStageLabel } from './queenStages'
import type { CalendarItem } from './types'

export default function CalendarItemText({ item }: { item: CalendarItem }) {
	const stageLabel = queenStageLabel(item)
	if (!stageLabel) return <>{item.label.fallback}</>

	const name = queenName(item)
	return (
		<>
			{name && `${name}: `}
			<T>{stageLabel}</T>
			{item.kind === 'GENERATED_REMINDER' && (
				<>
					{' ('}
					<T>forecast</T>)
				</>
			)}
		</>
	)
}

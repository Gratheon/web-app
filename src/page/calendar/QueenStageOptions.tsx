import { useTranslation as t } from '@/shared/translate'
import { QUEEN_STAGES } from './queenStages'

function StageOption({ value, label }: { value: string; label: string }) {
	return <option value={value}>{t(label)}</option>
}

export default function QueenStageOptions() {
	return (
		<>
			{QUEEN_STAGES.map((stage) => (
				<StageOption key={stage.value} {...stage} />
			))}
		</>
	)
}

import React from 'react'
import { useMutation } from 'urql'
import Button from '@/shared/button'
import inputStyles from '@/shared/input/styles.module.less'
import MessageError from '@/shared/messageError'
import T, { useTranslation as t } from '@/shared/translate'
import QueenStageOptions from './QueenStageOptions'
import { SET_QUEEN_STAGE } from './queenStages.queries'
import type { Queen } from './queenStages'
import styles from './styles.module.less'

type Props = {
	day: string
	queens: Queen[]
	initialQueenId: string | null
	onSaved: (familyId: string) => void
}

export default function QueenStageForm({
	day,
	queens,
	initialQueenId,
	onSaved,
}: Props) {
	const [queenId, setQueenId] = React.useState(
		initialQueenId || (queens.length === 1 ? queens[0].id : '')
	)
	const [stage, setStage] = React.useState('')
	const [error, setError] = React.useState<any>(null)
	const [state, setQueenStage] = useMutation(SET_QUEEN_STAGE)
	const hiveLabel = t('Hive')
	const unnamedLabel = t('Unnamed Queen')

	const handleSubmit = async (e: any) => {
		e.preventDefault()
		if (!queenId || !stage || state.fetching) return

		setError(null)
		const result = await setQueenStage({ familyId: queenId, stage, date: day })
		if (result.error) {
			setError(result.error)
			return
		}
		onSaved(queenId)
	}

	return (
		<form className={styles.queenStageForm} onSubmit={handleSubmit}>
			<MessageError error={error} />
			<label className={inputStyles.label} htmlFor="queen-stage-queen">
				<T>Queen stage</T>
			</label>
			<div className={styles.queenStageFields}>
				<select
					id="queen-stage-queen"
					aria-label={t('Select Queen')}
					className={styles.select}
					value={queenId}
					onChange={(e) => setQueenId((e.target as HTMLSelectElement).value)}
				>
					<option value="">{t('Select Queen')}</option>
					{queens.map((queen) => (
						<option key={queen.id} value={queen.id}>
							{queen.name || unnamedLabel}
							{queen.hiveNumber ? ` - ${hiveLabel} ${queen.hiveNumber}` : ''}
						</option>
					))}
				</select>
				<select
					aria-label={t('Queen stage')}
					className={styles.select}
					value={stage}
					onChange={(e) => setStage((e.target as HTMLSelectElement).value)}
				>
					<option value="">{t('Select stage')}</option>
					<QueenStageOptions />
				</select>
				<Button
					type="submit"
					color="green"
					loading={state.fetching}
					disabled={!queenId || !stage}
				>
					<T>Save stage</T>
				</Button>
			</div>
		</form>
	)
}

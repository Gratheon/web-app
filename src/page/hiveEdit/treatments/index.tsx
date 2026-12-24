import { useState } from 'react'

import { useMutation } from '@/api'
import Button from '@/shared/button'
import ErrorMessage from '@/shared/messageError'
import T from '@/shared/translate'
import Loader from '@/shared/loader'
import MessageSuccess from '@/shared/messageSuccess'

import styles from './styles.module.less'
import TreatmentList from './treatmentList'
import TreatmentTypeInput from './TreatmentTypeInput'
import { getHive, isEditable } from '@/models/hive'
import { useLiveQuery } from 'dexie-react-hooks'
import { addHiveLog, hiveLogActions } from '@/models/hiveLog'

export default function Treatments({ hiveId, boxId = null }) {
	const [treating, setTreating] = useState(false)
	const [treatmentType, setTreatmentType] = useState('')
	const [recentTypes, setRecentTypes] = useState<string[]>([])
	const [addedMsg, setAddedMsg] = useState('')

	const hive = useLiveQuery(() => getHive(+hiveId), [hiveId])

	let [addTreatmentMutation, { error }] =
		useMutation(`mutation treatHive($treatment: TreatmentOfHiveInput!) {
	treatHive(treatment: $treatment)
}
`)
	let [addTreatmentBoxMutation, { error: error2 }] =
		useMutation(`mutation treatBox($treatment: TreatmentOfBoxInput!) {
	treatBox(treatment: $treatment)
}
`)

	async function onTreat() {
		setTreating(true)

		if (boxId) {
			await addTreatmentBoxMutation({
				treatment: {
					boxId: +boxId,
					hiveId: +hiveId,
					type: treatmentType,
				},
			})
		} else {
			await addTreatmentMutation({
				treatment: {
					hiveId: +hiveId,
					type: treatmentType,
				},
			})
		}
		setRecentTypes((types) => [treatmentType, ...types])
		setTreatmentType('')
		await addHiveLog({
			hiveId: +hiveId,
			action: hiveLogActions.TREATMENT,
			title: 'Treatment added',
			details: boxId
				? `Treatment "${treatmentType}" added for section #${boxId}.`
				: `Treatment "${treatmentType}" added for hive.`,
		})
		setAddedMsg('Treatment added')
		setTreating(false)
	}

	return (
		<div className={styles.treatmentList}>
			{addedMsg && <MessageSuccess title={<T>Treatment added</T>} />}
			<ErrorMessage error={error || error2} />

			{treating && <Loader />}
			{!treating && <TreatmentList hiveId={hiveId} boxId={boxId} />}

			{hive && isEditable(hive) && (
				<div style="display:flex;">
					<TreatmentTypeInput
						value={treatmentType}
						onChange={setTreatmentType}
						recentTypes={recentTypes}
					/>

					<Button
						disabled={!treatmentType}
						loading={treating}
						onClick={() => onTreat()}
					>
						<T>Add treatment</T>
					</Button>
				</div>
			)}
		</div>
	)
}

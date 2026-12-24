import { useState } from 'react'

import { useMutation } from '@/api'
import EmptyFrameIcon from '@/icons/emptyFrameIcon'
import FoundationIcon from '@/icons/foundationIcon'
import FramesIcon from '@/icons/framesIcon'
import {
	Frame,
	FrameType,
	changeFramesType,
	frameTypes,
	isFrameWithSides,
} from '@/models/frames'
import { addHiveLog, hiveLogActions } from '@/models/hiveLog'
import Button from '@/shared/button'
import ErrorMessage from '@/shared/messageError'
import T, { useTranslation as t } from '@/shared/translate'

import styles from './styles.module.less'

const UPDATE_FRAMES_TYPE_MUTATION = `mutation updateFramesType($ids: [ID!]!, $type: FrameType!) {
	updateFramesType(ids: $ids, type: $type) {
		id
		type
	}
}`

type FrameTypeActionsProps = {
	hiveId: number
	boxId: number
	boxFrames: Frame[]
	selectedFrames: Frame[]
}

export default function FrameTypeActions({
	hiveId,
	boxId,
	boxFrames,
	selectedFrames,
}: FrameTypeActionsProps) {
	const tFrameTypeChanged = t('Frame type changed')
	const [updateFramesType] = useMutation(UPDATE_FRAMES_TYPE_MUTATION)
	const [saving, setSaving] = useState(false)
	const [error, setError] = useState<any>(null)

	async function convert(frames: Frame[], type: FrameType) {
		const ids = frames.map((frame) => +frame.id)
		setSaving(true)
		setError(null)

		try {
			const result = await updateFramesType({ ids: ids.map(String), type })
			if (result.error) {
				setError(result.error)
				return
			}

			await changeFramesType(ids, type)
			await addHiveLog({
				hiveId,
				action: hiveLogActions.STRUCTURE_CHANGE,
				title: tFrameTypeChanged,
				details: `Changed type to ${type} for frames ${ids
					.map((id) => `#${id}`)
					.join(', ')} in section #${boxId}.`,
			})
		} catch (e) {
			setError(e)
		} finally {
			setSaving(false)
		}
	}

	// Partitions and feeders inside the range are left as they are
	const convertible = selectedFrames.filter((frame) =>
		isFrameWithSides(frame.type)
	)
	const foundations = boxFrames.filter(
		(frame) => frame.type === frameTypes.FOUNDATION
	)
	const hasSelection = selectedFrames.length > 0

	if (hasSelection ? !convertible.length : !foundations.length) return null

	const notOfType = (type: FrameType) =>
		convertible.filter((frame) => frame.type !== type)
	const toComb = notOfType('EMPTY_COMB')
	const toFoundation = notOfType('FOUNDATION')
	const toVoid = notOfType('VOID')

	return (
		<div className={styles.wrap}>
			<ErrorMessage error={error} />

			{!hasSelection && (
				<Button
					loading={saving}
					onClick={() => convert(foundations, 'EMPTY_COMB')}
				>
					<FramesIcon />
					<T ctx="this is a button that marks all wax foundation frames of a beehive section as frames with comb built by bees">
						Convert foundations
					</T>
					<span>({foundations.length})</span>
				</Button>
			)}

			{hasSelection && (
				<>
					<div className={styles.label}>
						<T ctx="this is a label before buttons that change type of the selected beehive frames, followed by number of frames">
							Change frame type
						</T>{' '}
						<span data-testid="selected-frame-count">
							({convertible.length})
						</span>
					</div>
					<div className={styles.buttons}>
						{toComb.length > 0 && (
							<Button
								loading={saving}
								onClick={() => convert(toComb, 'EMPTY_COMB')}
							>
								<FramesIcon />
								<T ctx="this is a button that changes type of a beehive frame to a frame with comb built by bees">
									To comb
								</T>
							</Button>
						)}
						{toFoundation.length > 0 && (
							<Button
								loading={saving}
								color="white"
								onClick={() => convert(toFoundation, 'FOUNDATION')}
							>
								<FoundationIcon />
								<T ctx="this is a button that changes type of a beehive frame to a frame with a wax foundation sheet">
									To foundation
								</T>
							</Button>
						)}
						{toVoid.length > 0 && (
							<Button
								loading={saving}
								color="white"
								onClick={() => convert(toVoid, 'VOID')}
							>
								<EmptyFrameIcon />
								<T ctx="this is a button that changes type of a beehive frame to a wooden frame without any wax">
									To empty frame
								</T>
							</Button>
						)}
					</div>
					<div className={styles.hint}>
						<T ctx="this is a hint on how to select multiple beehive frames in a row">
							Shift + click or Shift + ← → selects several frames
						</T>
					</div>
				</>
			)}
		</div>
	)
}

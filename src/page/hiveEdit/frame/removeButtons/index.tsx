import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'

import { gql, useMutation } from '@/api'
import { useConfirm } from '@/hooks/useConfirm'
import DeleteIcon from '@/icons/deleteIcon'
import TrashIcon from '@/icons/trashIcon'
import { getFrameSideFile, removeFrameSidePhoto } from '@/models/frameSideFile'
import Button from '@/shared/button'
import ErrorMessage from '@/shared/messageError'
import { PopupButton, PopupButtonGroup } from '@/shared/popupButton'
import T from '@/shared/translate'

type RemoveButtonsProps = {
	frameSideId?: number
	iconOnly?: boolean
	onRemoveFrame: () => void
	children?: any
}

export default function RemoveButtons({
	frameSideId,
	iconOnly = false,
	onRemoveFrame,
	children = null,
}: RemoveButtonsProps) {
	const { confirm, ConfirmDialog } = useConfirm()
	const [removing, setRemoving] = useState(false)
	const [error, setError] = useState<any>(null)
	const [removePhotoMutation] = useMutation(gql`
		mutation removeFileFromFrameSide($frameSideId: ID!, $fileId: ID!) {
			removeFileFromFrameSide(frameSideId: $frameSideId, fileId: $fileId)
		}
	`)
	const frameSideFile = useLiveQuery(
		() => (frameSideId ? getFrameSideFile({ frameSideId }) : null),
		[frameSideId],
		null
	)

	const fileId = Number(frameSideFile?.fileId)

	async function onRemove() {
		const confirmed = await confirm(
			'Remove this photo with its detections and drawings? Photos from past inspections are kept.',
			{ confirmText: 'Remove', isDangerous: true }
		)
		if (!confirmed) return

		setError(null)
		setRemoving(true)
		try {
			const result = await removePhotoMutation({ frameSideId, fileId })
			if (result?.error) {
				setError(result.error)
				return
			}
			await removeFrameSidePhoto(frameSideId, fileId)
		} catch (e) {
			setError(e)
		} finally {
			setRemoving(false)
		}
	}

	const removeFrameButton = (
		<Button
			color="red"
			title="Remove frame"
			iconOnly={iconOnly}
			onClick={onRemoveFrame}
		>
			<DeleteIcon />
			{!iconOnly && (
				<span>
					<T>Remove frame</T>
				</span>
			)}
		</Button>
	)

	return (
		<>
			<ErrorMessage error={error} />
			{fileId || children ? (
				<PopupButtonGroup>
					{removeFrameButton}
					<PopupButton align="right" color="red">
						{children}
						{fileId > 0 && (
							<Button
								color="red"
								title="Remove photo"
								loading={removing}
								onClick={onRemove}
							>
								<TrashIcon size={16} />
								<span>
									<T ctx="button that deletes the photo of a beehive frame side">
										Remove photo
									</T>
								</span>
							</Button>
						)}
					</PopupButton>
				</PopupButtonGroup>
			) : (
				removeFrameButton
			)}
			{ConfirmDialog}
		</>
	)
}

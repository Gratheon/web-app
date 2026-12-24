import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'

import { gql, useMutation } from '@/api'
import { useConfirm } from '@/hooks/useConfirm'
import TrashIcon from '@/icons/trashIcon'
import { getFrameSideFile, removeFrameSidePhoto } from '@/models/frameSideFile'
import Button from '@/shared/button'
import ErrorMessage from '@/shared/messageError'
import T from '@/shared/translate'

type RemovePhotoButtonProps = {
	frameSideId: number
	iconOnly?: boolean
}

export default function RemovePhotoButton({
	frameSideId,
	iconOnly = false,
}: RemovePhotoButtonProps) {
	const { confirm, ConfirmDialog } = useConfirm()
	const [removing, setRemoving] = useState(false)
	const [error, setError] = useState<any>(null)
	const [removePhotoMutation] = useMutation(gql`
		mutation removeFileFromFrameSide($frameSideId: ID!, $fileId: ID!) {
			removeFileFromFrameSide(frameSideId: $frameSideId, fileId: $fileId)
		}
	`)
	const frameSideFile = useLiveQuery(
		() => getFrameSideFile({ frameSideId }),
		[frameSideId],
		null
	)

	const fileId = Number(frameSideFile?.fileId)
	if (!fileId) return null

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

	return (
		<>
			<ErrorMessage error={error} />
			<Button
				color="red"
				title="Remove photo"
				iconOnly={iconOnly}
				loading={removing}
				onClick={onRemove}
			>
				<TrashIcon size={16} />
				{!iconOnly && (
					<span>
						<T ctx="button that deletes the photo of a beehive frame side">
							Remove photo
						</T>
					</span>
				)}
			</Button>
			{ConfirmDialog}
		</>
	)
}

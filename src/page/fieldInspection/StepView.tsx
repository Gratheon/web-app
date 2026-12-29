import { useRef, useState } from 'react'

import {
	addPhoto,
	FieldInspection,
	FieldMedia,
	FieldStep,
	findPhoto,
} from '@/models/fieldInspection'
import T from '@/shared/translate'

import FrameMap from './FrameMap'
import styles from './styles.module.less'
import { useObjectUrl } from './useObjectUrl'

const SUPPORTED_IMAGE_TYPES = [
	'image/jpeg',
	'image/png',
	'image/gif',
	'image/webp',
]
// `capture` opens the camera only on touch devices
const hasCamera = window.matchMedia?.('(pointer: coarse)').matches
const MAX_FILE_SIZE_BYTES = 30 * 1024 * 1024

export default function StepView({
	inspection,
	step,
	media,
}: {
	inspection: FieldInspection
	step: FieldStep
	media: FieldMedia[]
}) {
	const hasSeveralSections = inspection.steps.some(
		(item) => item.section !== step.section
	)

	return (
		<>
			<FrameMap inspection={inspection} media={media} section={step.section} />
			<h1 className={styles.target} aria-live="polite">
				<span>
					<T>Frame</T> {step.frame}
				</span>
				<span className={styles.side}>
					{step.side === 'left' ? <T>left side</T> : <T>right side</T>}
				</span>
				{hasSeveralSections && (
					<small>
						<T>Section</T> {step.section}
					</small>
				)}
			</h1>
			<Photo
				key={step.frameSideId}
				inspection={inspection}
				step={step}
				media={media}
			/>
		</>
	)
}

export function NextLabel({
	step,
	next,
}: {
	step: FieldStep
	next?: FieldStep
}) {
	if (!next) return <T>Summary</T>
	if (next.section !== step.section) return <T>Next section</T>
	if (next.frame !== step.frame) return <T>Next frame</T>
	return <T ctx="turn the hive frame to its other side">Flip the frame</T>
}

function Photo({
	inspection,
	step,
	media,
}: {
	inspection: FieldInspection
	step: FieldStep
	media: FieldMedia[]
}) {
	const inputRef = useRef<HTMLInputElement>(null)
	const [error, setError] = useState<'format' | 'save' | null>(null)
	const photo = findPhoto(step, media)
	const url = useObjectUrl(photo?.file)

	async function onChange(event: any) {
		const input = event.target as HTMLInputElement
		const file = input.files?.[0]
		// Allows choosing the same file again
		input.value = ''
		if (!file) return

		if (
			!SUPPORTED_IMAGE_TYPES.includes(file.type) ||
			file.size > MAX_FILE_SIZE_BYTES
		) {
			setError('format')
			return
		}
		try {
			await addPhoto(inspection, step, file)
			setError(null)
		} catch (saveError) {
			console.error('Failed to store a photo on the device', saveError)
			setError('save')
		}
	}

	return (
		<div className={styles.photo}>
			<input
				ref={inputRef}
				type="file"
				accept="image/*"
				// Opens the camera on phones, a file dialog on computers
				capture="environment"
				hidden
				onChange={onChange}
			/>
			{url && <img src={url} alt="" />}
			{step.existingFileId && (
				<p className={styles.hint}>
					<T>This side already has a photo.</T>
				</p>
			)}
			<button
				type="button"
				className={`${styles.bigButton} ${photo || step.existingFileId ? styles.retake : styles.camera}`}
				onClick={() => inputRef.current?.click()}
			>
				<span aria-hidden="true">📷</span>
				{photo || step.existingFileId ? (
					<T>Replace photo</T>
				) : hasCamera ? (
					<T>Take photo</T>
				) : (
					<T>Choose photo</T>
				)}
			</button>
			{error === 'format' && (
				<p className={styles.error} role="alert">
					<T>Only JPEG, PNG, GIF and WebP photos up to 30 MB are supported.</T>
				</p>
			)}
			{error === 'save' && (
				<p className={styles.error} role="alert">
					<T>
						The photo was not saved. Check that the device has enough free
						space.
					</T>
				</p>
			)}
		</div>
	)
}

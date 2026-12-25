import { useRef, useState } from 'react'

import {
	addPhoto,
	FieldInspection,
	FieldMedia,
	FieldStep,
	findPhoto,
	hasNotes,
	hasPhoto,
	updateEntry,
	updateFieldInspection,
} from '@/models/fieldInspection'
import T, { useTranslation as t } from '@/shared/translate'

import NoteEditor from './NoteEditor'
import styles from './styles.module.less'
import { useObjectUrl } from './useObjectUrl'

const SUPPORTED_IMAGE_TYPES = [
	'image/jpeg',
	'image/png',
	'image/gif',
	'image/webp',
]
const MAX_FILE_SIZE_BYTES = 30 * 1024 * 1024

export default function StepView({
	inspection,
	media,
}: {
	inspection: FieldInspection
	media: FieldMedia[]
}) {
	const { hiveId, steps, currentStep } = inspection
	const step = steps[currentStep]
	const next = steps[currentStep + 1]
	const key = String(step.frameSideId)
	const isDone = hasPhoto(step, media)
	const hasSeveralSections = steps.some((item) => item.section !== step.section)

	const goTo = (index: number) =>
		updateFieldInspection(hiveId, { currentStep: index })

	async function goNext() {
		if (!isDone) await updateEntry(hiveId, key, { skipped: true })
		await goTo(currentStep + 1)
	}

	return (
		<>
			<div className={styles.body}>
				<FrameMap inspection={inspection} media={media} onSelect={goTo} />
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
				<Photo key={key} inspection={inspection} step={step} media={media} />
				<NoteEditor
					key={`note-${key}`}
					inspection={inspection}
					noteKey={key}
					media={media}
				/>
			</div>
			<footer className={styles.footer}>
				<button
					type="button"
					className={styles.bigButton}
					disabled={currentStep === 0}
					onClick={() => goTo(currentStep - 1)}
				>
					<T>Back</T>
				</button>
				<button
					type="button"
					className={`${styles.bigButton} ${isDone ? styles.primary : ''}`}
					onClick={goNext}
				>
					<span>
						<NextLabel step={step} next={next} />
						{!isDone && (
							<small>
								<T>without photo</T>
							</small>
						)}
					</span>
				</button>
			</footer>
		</>
	)
}

function NextLabel({ step, next }: { step: FieldStep; next?: FieldStep }) {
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
				) : (
					<T>Take photo</T>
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

/** Frames of the current section as seen from above, to find the right one in the hive. */
function FrameMap({
	inspection,
	media,
	onSelect,
}: {
	inspection: FieldInspection
	media: FieldMedia[]
	onSelect: (index: number) => void
}) {
	const { steps, currentStep, entries } = inspection
	const current = steps[currentStep]
	const frameLabel = t('Frame')
	const frames = [
		...new Set(
			steps
				.filter((step) => step.section === current.section)
				.map((step) => step.frame)
		),
	]

	return (
		<div className={styles.map}>
			{frames.map((frame) => {
				const sides = steps
					.map((step, index) => ({ step, index }))
					.filter(
						({ step }) =>
							step.section === current.section && step.frame === frame
					)
				return (
					<button
						key={frame}
						type="button"
						aria-label={`${frameLabel} ${frame}`}
						aria-current={frame === current.frame ? 'step' : undefined}
						className={styles.mapFrame}
						onClick={() => onSelect(sides[0].index)}
					>
						<span className={styles.mapSides}>
							{sides.map(({ step, index }) => {
								const key = String(step.frameSideId)
								const notes = media.filter((item) => item.key === key)
								return (
									<i
										key={key}
										className={[
											hasPhoto(step, media)
												? styles.mapDone
												: entries[key]?.skipped
													? styles.mapSkipped
													: '',
											hasNotes(entries[key], notes) ? styles.mapNote : '',
											index === currentStep ? styles.mapCurrent : '',
										].join(' ')}
									/>
								)
							})}
						</span>
						{frame}
					</button>
				)
			})}
		</div>
	)
}

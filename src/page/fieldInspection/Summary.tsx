import {
	FieldInspection,
	FieldMedia,
	HIVE_KEY,
	hasNotes,
	hasPhoto,
	isMediaPending,
	updateFieldInspection,
} from '@/models/fieldInspection'
import T from '@/shared/translate'

import NoteEditor from './NoteEditor'
import styles from './styles.module.less'

export default function Summary({
	inspection,
	media,
	onDiscard,
}: {
	inspection: FieldInspection
	media: FieldMedia[]
	onDiscard: () => void
}) {
	const { hiveId, steps, entries } = inspection
	const photoCount = steps.filter((step) => hasPhoto(step, media)).length
	const isTranscriptPending = media.some(
		(item) => item.kind === 'audio' && isMediaPending(item)
	)
	const stepsWithNotes = steps.filter((step) => {
		const key = String(step.frameSideId)
		return hasNotes(
			entries[key],
			media.filter((item) => item.key === key)
		)
	})

	return (
		<>
			<div className={styles.body}>
				<h1 className={styles.target}>
					<T>Summary</T>
				</h1>
				{steps.length > 0 && (
					<p className={styles.count}>
						<T>Frame sides with photos</T>: {photoCount} / {steps.length}
					</p>
				)}
				<section className={styles.card}>
					<h2>
						<T>Notes about the whole hive</T>
					</h2>
					<NoteEditor
						key={HIVE_KEY}
						inspection={inspection}
						noteKey={HIVE_KEY}
						media={media}
					/>
				</section>
				{stepsWithNotes.map((step) => (
					<section key={step.frameSideId} className={styles.card}>
						<h2>
							<T>Section</T> {step.section}, <T>Frame</T> {step.frame},{' '}
							{step.side === 'left' ? <T>left side</T> : <T>right side</T>}
						</h2>
						<NoteEditor
							inspection={inspection}
							noteKey={String(step.frameSideId)}
							media={media}
							canRecord={false}
						/>
					</section>
				))}
				{isTranscriptPending && (
					<p className={styles.hint}>
						<T>
							Some voice notes are not transcribed yet. Save the inspection
							later if you want to correct their text first.
						</T>
					</p>
				)}
				<button type="button" className={styles.linkButton} onClick={onDiscard}>
					<T>Delete this inspection</T>
				</button>
			</div>
			<footer className={styles.footer}>
				<button
					type="button"
					className={styles.bigButton}
					disabled={steps.length === 0}
					onClick={() =>
						updateFieldInspection(hiveId, { currentStep: steps.length - 1 })
					}
				>
					<T>Back</T>
				</button>
				<button
					type="button"
					className={`${styles.bigButton} ${styles.primary}`}
					onClick={() => updateFieldInspection(hiveId, { status: 'finishing' })}
				>
					<T>Save inspection</T>
				</button>
			</footer>
		</>
	)
}

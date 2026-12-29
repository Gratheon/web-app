import {
	FieldInspection,
	FieldMedia,
	hasNotes,
	hasPhoto,
	isMediaPending,
} from '@/models/fieldInspection'
import T from '@/shared/translate'

import FrameMap from './FrameMap'
import NoteEditor from './NoteEditor'
import styles from './styles.module.less'

export default function Summary({
	inspection,
	media,
}: {
	inspection: FieldInspection
	media: FieldMedia[]
}) {
	const { steps, entries } = inspection
	const photoCount = steps.filter((step) => hasPhoto(step, media)).length
	const sections = [...new Set(steps.map((step) => step.section))]
	const isTranscriptPending = media.some(
		(item) => item.kind === 'audio' && isMediaPending(item)
	)
	// Notes were made per frame side before, such drafts may still be on devices
	const stepsWithNotes = steps.filter((step) => {
		const key = String(step.frameSideId)
		return hasNotes(
			entries[key],
			media.filter((item) => item.key === key)
		)
	})

	return (
		<>
			<h1 className={styles.target}>
				<T>Summary</T>
			</h1>
			{steps.length > 0 && (
				<p className={styles.count}>
					<T>Frame sides with photos</T>: {photoCount} / {steps.length}
				</p>
			)}
			{sections.map((section) => (
				<div key={section}>
					{sections.length > 1 && (
						<p className={styles.hint}>
							<T>Section</T> {section}
						</p>
					)}
					<FrameMap inspection={inspection} media={media} section={section} />
				</div>
			))}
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
					/>
				</section>
			))}
			{isTranscriptPending && (
				<p className={styles.hint}>
					<T>
						Some voice notes are not transcribed yet. Save the inspection later
						if you want to correct their text first.
					</T>
				</p>
			)}
		</>
	)
}

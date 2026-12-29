import { useState } from 'react'

import {
	FieldInspection,
	FieldMedia,
	hasPhoto,
	HIVE_KEY,
	updateEntry,
	updateFieldInspection,
} from '@/models/fieldInspection'
import T from '@/shared/translate'

import NoteEditor from './NoteEditor'
import StepView, { NextLabel } from './StepView'
import styles from './styles.module.less'
import Summary from './Summary'
import { VoiceRecorder } from './useVoiceRecorder'
import VoiceButton from './VoiceButton'

/**
 * Notes and the recorder belong to the whole hive: they stay on the screen
 * while the user goes from frame to frame.
 */
export default function Draft({
	inspection,
	media,
	recorder,
	onDiscard,
}: {
	inspection: FieldInspection
	media: FieldMedia[]
	recorder: VoiceRecorder
	onDiscard: () => void
}) {
	const { hiveId, steps, currentStep } = inspection
	const [saving, setSaving] = useState(false)
	const step = steps[currentStep]
	const isDone = step && hasPhoto(step, media)

	const goTo = (index: number) =>
		updateFieldInspection(hiveId, { currentStep: index })

	async function goNext() {
		if (!isDone) {
			await updateEntry(hiveId, String(step.frameSideId), { skipped: true })
		}
		await goTo(currentStep + 1)
	}

	async function save() {
		setSaving(true)
		// The inspection must not be completed without the last recording
		await recorder.stop()
		await updateFieldInspection(hiveId, { status: 'finishing' })
	}

	return (
		<>
			<div className={`${styles.body} ${styles.draft}`}>
				<div className={styles.main}>
					{step ? (
						<StepView inspection={inspection} step={step} media={media} />
					) : (
						<Summary inspection={inspection} media={media} />
					)}
				</div>
				<section className={styles.card}>
					<h2>
						<T>Notes about the whole hive</T>
					</h2>
					<NoteEditor
						inspection={inspection}
						noteKey={HIVE_KEY}
						media={media}
					/>
				</section>
				{!step && (
					<button
						type="button"
						className={styles.linkButton}
						onClick={onDiscard}
					>
						<T>Delete this inspection</T>
					</button>
				)}
			</div>
			<footer className={styles.footer}>
				<VoiceButton recorder={recorder} />
				<button
					type="button"
					className={styles.bigButton}
					disabled={saving || currentStep === 0}
					onClick={() => goTo(Math.min(currentStep, steps.length) - 1)}
				>
					<T>Back</T>
				</button>
				{step ? (
					<button
						type="button"
						className={`${styles.bigButton} ${isDone ? styles.primary : ''}`}
						onClick={goNext}
					>
						<span>
							<NextLabel step={step} next={steps[currentStep + 1]} />
							{!isDone && (
								<small>
									<T>without photo</T>
								</small>
							)}
						</span>
					</button>
				) : (
					<button
						type="button"
						className={`${styles.bigButton} ${styles.primary}`}
						disabled={saving}
						onClick={save}
					>
						<T>Save inspection</T>
					</button>
				)}
			</footer>
		</>
	)
}

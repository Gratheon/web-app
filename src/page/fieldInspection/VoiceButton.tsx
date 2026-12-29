import T from '@/shared/translate'

import styles from './styles.module.less'
import { isRecordingSupported, VoiceRecorder } from './useVoiceRecorder'

export default function VoiceButton({ recorder }: { recorder: VoiceRecorder }) {
	const { state, seconds, error, start, stop } = recorder
	const isRecording = state === 'recording'

	if (!isRecordingSupported()) return null

	const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

	return (
		<div className={styles.voice}>
			{error === 'microphone' && (
				<p className={styles.error} role="alert">
					<T>
						The microphone is not available. Allow access to it in the browser
						settings or type the note.
					</T>
				</p>
			)}
			{error === 'save' && (
				<p className={styles.error} role="alert">
					<T>The voice note was not saved. Please record it again.</T>
				</p>
			)}
			<button
				type="button"
				className={`${styles.voiceButton} ${isRecording ? styles.recording : ''}`}
				disabled={state === 'starting'}
				onClick={isRecording ? stop : start}
			>
				<span aria-hidden="true">{isRecording ? '■' : '🎙️'}</span>
				{isRecording ? (
					<span>
						<T>Stop recording</T> {time}
					</span>
				) : (
					<T>Record a voice note</T>
				)}
			</button>
		</div>
	)
}

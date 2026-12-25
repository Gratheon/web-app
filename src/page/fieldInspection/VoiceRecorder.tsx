import { useEffect, useRef, useState } from 'react'

import T from '@/shared/translate'

import styles from './styles.module.less'
import { toWavFile } from './wav'

// Keeps the WAV file under the 10 MB limit of the server
const MAX_DURATION_SECONDS = 4 * 60

export const isRecordingSupported = () =>
	typeof MediaRecorder !== 'undefined' &&
	Boolean(navigator.mediaDevices?.getUserMedia)

/**
 * Leaving the screen stops the recording and still saves it. Mount it with a `key`
 * of the place the note belongs to, `onRecorded` of the first render is used.
 */
export default function VoiceRecorder({
	onRecorded,
}: {
	onRecorded: (file: File) => Promise<void>
}) {
	const [state, setState] = useState<'idle' | 'starting' | 'recording'>('idle')
	const [seconds, setSeconds] = useState(0)
	const [error, setError] = useState<'microphone' | 'save' | null>(null)
	const recorderRef = useRef<MediaRecorder | null>(null)
	const mounted = useRef(true)
	const onRecordedRef = useRef(onRecorded)

	function stop() {
		if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
	}

	useEffect(() => {
		mounted.current = true
		return () => {
			mounted.current = false
			stop()
		}
	}, [])

	useEffect(() => {
		if (state !== 'recording') return
		const startedAt = Date.now()
		const interval = setInterval(() => {
			const passed = Math.floor((Date.now() - startedAt) / 1000)
			setSeconds(passed)
			if (passed >= MAX_DURATION_SECONDS) stop()
		}, 250)
		return () => clearInterval(interval)
	}, [state])

	async function start() {
		setError(null)
		setSeconds(0)
		setState('starting')

		let stream: MediaStream
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true })
		} catch (microphoneError) {
			console.error('Microphone is not available', microphoneError)
			setError('microphone')
			setState('idle')
			return
		}
		const release = () => stream.getTracks().forEach((track) => track.stop())
		// The user moved on while the browser was asking for a permission
		if (!mounted.current) return release()

		const chunks: Blob[] = []
		const recorder = new MediaRecorder(stream)
		recorder.ondataavailable = (event) => chunks.push(event.data)
		recorder.onstop = async () => {
			release()
			setState('idle')
			try {
				const recording = new Blob(chunks, { type: recorder.mimeType })
				await onRecordedRef.current(await toWavFile(recording))
			} catch (saveError) {
				console.error('Failed to save a voice note', saveError)
				setError('save')
			}
		}
		recorder.start()
		recorderRef.current = recorder
		setState('recording')
	}

	if (!isRecordingSupported()) return null

	const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

	return (
		<>
			<button
				type="button"
				className={`${styles.voiceButton} ${state === 'recording' ? styles.recording : ''}`}
				disabled={state === 'starting'}
				onClick={state === 'recording' ? stop : start}
			>
				<span aria-hidden="true">{state === 'recording' ? '■' : '🎙️'}</span>
				{state === 'recording' ? (
					<span>
						<T>Stop recording</T> {time}
					</span>
				) : (
					<T>Record a voice note</T>
				)}
			</button>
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
		</>
	)
}

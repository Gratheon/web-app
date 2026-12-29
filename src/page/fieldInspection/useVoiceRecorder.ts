import { useEffect, useRef, useState } from 'react'

import { toWavFile } from './wav'

// Keeps every WAV file under the 10 MB limit of the server
const MAX_SEGMENT_MS = 4 * 60 * 1000
// Shorter recordings are not worth splitting when the camera covers the page
const MIN_SEGMENT_MS = 30 * 1000

export type VoiceRecorder = {
	state: 'idle' | 'starting' | 'recording'
	seconds: number
	error: 'microphone' | 'save' | null
	start: () => Promise<void>
	/** Resolves after everything recorded so far is saved */
	stop: () => Promise<void>
}

export const isRecordingSupported = () =>
	typeof MediaRecorder !== 'undefined' &&
	Boolean(navigator.mediaDevices?.getUserMedia)

/**
 * Records until it is stopped, so that one recording covers the whole hive.
 * Long recordings are saved in parts. Unmounting stops and saves too.
 */
export function useVoiceRecorder(
	onRecorded: (file: File) => Promise<void>
): VoiceRecorder {
	const [state, setState] = useState<VoiceRecorder['state']>('idle')
	const [seconds, setSeconds] = useState(0)
	const [error, setError] = useState<VoiceRecorder['error']>(null)
	const recorderRef = useRef<MediaRecorder | null>(null)
	const segmentStartedAt = useRef(0)
	const isWanted = useRef(false)
	const saving = useRef<Promise<unknown>>(Promise.resolve())
	const onRecordedRef = useRef(onRecorded)
	onRecordedRef.current = onRecorded

	function startSegment(stream: MediaStream) {
		const chunks: Blob[] = []
		const recorder = new MediaRecorder(stream)
		recorder.ondataavailable = (event) => chunks.push(event.data)
		const saved = new Promise<void>((resolve) => {
			recorder.onstop = async () => {
				// Otherwise the next part is already being recorded. The system stops
				// the recorder too, for example when a call takes the microphone.
				if (recorderRef.current === recorder) {
					recorderRef.current = null
					stream.getTracks().forEach((track) => track.stop())
					setState('idle')
				}
				try {
					const recording = new Blob(chunks, { type: recorder.mimeType })
					await onRecordedRef.current(await toWavFile(recording))
				} catch (saveError) {
					console.error('Failed to save a voice note', saveError)
					setError('save')
				} finally {
					resolve()
				}
			}
		})
		recorder.start()
		recorderRef.current = recorder
		segmentStartedAt.current = Date.now()
		saving.current = Promise.all([saving.current, saved])
	}

	function saveSegment() {
		const recorder = recorderRef.current
		if (recorder?.state !== 'recording') return
		try {
			startSegment(recorder.stream)
		} catch (segmentError) {
			console.error('Failed to continue the recording', segmentError)
		}
		recorder.stop()
	}

	async function stop() {
		isWanted.current = false
		if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
		await saving.current
	}

	async function start() {
		if (isWanted.current && state !== 'idle') return
		isWanted.current = true
		setError(null)
		setSeconds(0)
		setState('starting')

		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
			// The user moved on while the browser was asking for a permission
			if (!isWanted.current) {
				stream.getTracks().forEach((track) => track.stop())
				setState('idle')
				return
			}
			startSegment(stream)
			setState('recording')
		} catch (microphoneError) {
			console.error('Microphone is not available', microphoneError)
			setError('microphone')
			setState('idle')
		}
	}

	useEffect(
		() => () => {
			stop()
		},
		[]
	)

	useEffect(() => {
		if (state !== 'recording') return
		const startedAt = Date.now()
		const segmentAge = () => Date.now() - segmentStartedAt.current
		const interval = setInterval(() => {
			setSeconds(Math.floor((Date.now() - startedAt) / 1000))
			if (segmentAge() >= MAX_SEGMENT_MS) saveSegment()
		}, 250)

		// A locked screen would stop the recording
		let ended = false
		let lock: WakeLockSentinel | undefined
		async function keepScreenOn() {
			try {
				lock = await navigator.wakeLock?.request('screen')
				if (ended) await lock?.release()
			} catch (lockError) {
				console.debug('Screen can not be kept on', lockError)
			}
		}
		function onVisibilityChange() {
			// The browser may unload the page while the camera app is open
			if (document.hidden && segmentAge() >= MIN_SEGMENT_MS) saveSegment()
			// The lock is lost whenever the page is hidden
			if (!document.hidden) keepScreenOn()
		}
		keepScreenOn()
		document.addEventListener('visibilitychange', onVisibilityChange)

		return () => {
			ended = true
			clearInterval(interval)
			document.removeEventListener('visibilitychange', onVisibilityChange)
			lock?.release().catch(() => {})
		}
	}, [state])

	return { state, seconds, error, start, stop }
}

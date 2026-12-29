import { render as renderPreact } from 'preact'
import { act } from 'react-dom/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./wav', () => ({ toWavFile: async (blob: Blob) => blob }))

import { useVoiceRecorder, VoiceRecorder } from './useVoiceRecorder'

class FakeRecorder {
	state = 'inactive'
	mimeType = 'audio/webm'
	ondataavailable?: (event: any) => void
	onstop?: () => void
	constructor(public stream: any) {}
	start() {
		this.state = 'recording'
	}
	stop() {
		this.state = 'inactive'
		this.ondataavailable?.({ data: new Blob(['x']) })
		this.onstop?.()
	}
}

describe('useVoiceRecorder', () => {
	let container: HTMLDivElement
	const hook = {} as { current: VoiceRecorder }
	const onRecorded = vi.fn()
	const stopTrack = vi.fn()
	const getUserMedia = vi.fn()

	const Probe = ({ target }: { target: typeof hook }) => {
		Object.assign(target, { current: useVoiceRecorder(onRecorded) })
		return null
	}

	beforeEach(async () => {
		vi.useFakeTimers()
		vi.resetAllMocks()
		getUserMedia.mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] })
		vi.stubGlobal('MediaRecorder', FakeRecorder)
		vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
		container = document.createElement('div')
		await act(async () => renderPreact(<Probe target={hook} />, container))
	})
	afterEach(() => {
		renderPreact(null, container)
		vi.useRealTimers()
		vi.unstubAllGlobals()
	})

	it('waits until the recording is saved', async () => {
		let finishSaving = () => {}
		onRecorded.mockReturnValue(
			new Promise<void>((resolve) => (finishSaving = resolve))
		)
		await act(() => hook.current.start())
		expect(hook.current.state).toBe('recording')

		let stopped = false
		const stopping = hook.current.stop().then(() => (stopped = true))
		await act(() => vi.advanceTimersByTimeAsync(10))
		expect(onRecorded).toHaveBeenCalledTimes(1)
		expect(stopped).toBe(false)

		finishSaving()
		await stopping
		expect(hook.current.state).toBe('idle')
		expect(stopTrack).toHaveBeenCalledTimes(1)
	})

	it('saves a long recording in parts without stopping it', async () => {
		await act(() => hook.current.start())
		await act(() => vi.advanceTimersByTimeAsync(4 * 60 * 1000 + 500))

		expect(onRecorded).toHaveBeenCalledTimes(1)
		expect(hook.current.state).toBe('recording')
		expect(stopTrack).not.toHaveBeenCalled()

		await act(() => hook.current.stop())
		expect(onRecorded).toHaveBeenCalledTimes(2)
	})

	it('does not record when it was stopped before the permission is given', async () => {
		let allow = (_stream: any) => {}
		getUserMedia.mockReturnValue(new Promise((resolve) => (allow = resolve)))
		await act(async () => {
			const starting = hook.current.start()
			await hook.current.stop()
			allow({ getTracks: () => [{ stop: stopTrack }] })
			await starting
		})

		expect(hook.current.state).toBe('idle')
		expect(stopTrack).toHaveBeenCalledTimes(1)
	})

	it('saves the recording when the page is left', async () => {
		await act(() => hook.current.start())
		renderPreact(null, container)
		await vi.advanceTimersByTimeAsync(10)
		expect(onRecorded).toHaveBeenCalledTimes(1)
	})
})

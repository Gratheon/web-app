// Browsers record different formats (WebM on Android, MP4 on iOS). WAV is
// played everywhere and accepted by the transcription service.

const SAMPLE_RATE = 16_000
const HEADER_BYTES = 44

export function encodeWav(
	samples: Float32Array,
	sampleRate = SAMPLE_RATE
): ArrayBuffer {
	const buffer = new ArrayBuffer(HEADER_BYTES + samples.length * 2)
	const view = new DataView(buffer)
	const writeText = (offset: number, text: string) =>
		[...text].forEach((char, index) =>
			view.setUint8(offset + index, char.charCodeAt(0))
		)

	writeText(0, 'RIFF')
	view.setUint32(4, buffer.byteLength - 8, true)
	writeText(8, 'WAVE')
	writeText(12, 'fmt ')
	view.setUint32(16, 16, true)
	view.setUint16(20, 1, true) // PCM
	view.setUint16(22, 1, true) // mono
	view.setUint32(24, sampleRate, true)
	view.setUint32(28, sampleRate * 2, true)
	view.setUint16(32, 2, true)
	view.setUint16(34, 16, true)
	writeText(36, 'data')
	view.setUint32(40, samples.length * 2, true)

	samples.forEach((sample, index) => {
		const value = Math.max(-1, Math.min(1, sample))
		view.setInt16(HEADER_BYTES + index * 2, value * 0x7fff, true)
	})
	return buffer
}

export async function toWavFile(recording: Blob): Promise<File> {
	const context = new AudioContext()
	try {
		const audio = await context.decodeAudioData(await recording.arrayBuffer())
		const offline = new OfflineAudioContext(
			1,
			Math.ceil(audio.duration * SAMPLE_RATE),
			SAMPLE_RATE
		)
		const source = offline.createBufferSource()
		source.buffer = audio
		source.connect(offline.destination)
		source.start()
		const rendered = await offline.startRendering()

		return new File([encodeWav(rendered.getChannelData(0))], 'note.wav', {
			type: 'audio/wav',
		})
	} finally {
		await context.close()
	}
}

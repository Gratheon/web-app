import { expect, it } from 'vitest'

import { encodeWav } from './wav'

it('encodes 16-bit mono WAV and clips loud samples', () => {
	const view = new DataView(encodeWav(new Float32Array([0, 1, -1, 2]), 16000))
	const text = (offset: number) =>
		String.fromCharCode(
			...[0, 1, 2, 3].map((index) => view.getUint8(offset + index))
		)

	expect([text(0), text(8), text(36)]).toEqual(['RIFF', 'WAVE', 'data'])
	expect(view.byteLength).toBe(44 + 8)
	expect(view.getUint32(4, true)).toBe(44)
	expect(view.getUint32(24, true)).toBe(16000)
	expect(view.getUint32(40, true)).toBe(8)
	expect(
		[0, 1, 2, 3].map((index) => view.getInt16(44 + index * 2, true))
	).toEqual([0, 32767, -32767, 32767])
})

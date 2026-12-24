import { describe, expect, it } from 'vitest'

import { getFrameRange, getShiftedFocusId } from './frameSelection'

// Unordered on purpose, ids do not follow positions
const frames = [
	{ id: 30, position: 3 },
	{ id: 11, position: 1 },
	{ id: 25, position: 5 },
	{ id: 42, position: 2 },
]

const ids = (selected: { id: number }[]) => selected.map((frame) => frame.id)

describe('getFrameRange', () => {
	it('selects everything between two frames by position in both directions', () => {
		expect(ids(getFrameRange(frames, 42, 25))).toEqual([42, 30, 25])
		expect(ids(getFrameRange(frames, 30, 11))).toEqual([11, 42, 30])
	})

	it('selects only the anchor when focus is missing or was removed', () => {
		expect(ids(getFrameRange(frames, 42, null))).toEqual([42])
		expect(ids(getFrameRange(frames, 42, 999))).toEqual([42])
	})

	it('selects nothing without an anchor in this box', () => {
		expect(getFrameRange(frames, null, 42)).toEqual([])
		expect(getFrameRange(frames, 999, 42)).toEqual([])
	})
})

describe('getShiftedFocusId', () => {
	it('moves by one frame and stops at box edges', () => {
		expect(getShiftedFocusId(frames, 30, 1)).toBe(25)
		expect(getShiftedFocusId(frames, 30, -1)).toBe(42)
		expect(getShiftedFocusId(frames, 25, 1)).toBe(25)
		expect(getShiftedFocusId(frames, 11, -1)).toBe(11)
	})
})

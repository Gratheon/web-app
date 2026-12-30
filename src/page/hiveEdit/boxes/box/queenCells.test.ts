import { describe, expect, it } from 'vitest'

import { getQueenCellFinding } from './queenCells'

const cups = (c: number) => [{ n: '10', c }]
const frame = (left?: any, right?: any) => ({
	leftId: 1,
	rightId: 2,
	leftSide: { frameSideFile: left },
	rightSide: { frameSideFile: right },
})

describe('getQueenCellFinding', () => {
	it('returns nothing without detections', () => {
		expect(getQueenCellFinding(frame(), {})).toBeNull()
		expect(getQueenCellFinding({}, {})).toBeNull()
		expect(
			getQueenCellFinding(frame({ fileId: 5, detectedQueenCups: [] }), {
				1: { fileId: '5', detectedQueenCups: null },
			})
		).toBeNull()
	})

	it('picks the side with the highest confidence', () => {
		expect(
			getQueenCellFinding(
				frame(
					{ fileId: 5, detectedQueenCups: cups(0.6) },
					{ fileId: 6, detectedQueenCups: cups(0.92) }
				),
				{}
			)
		).toEqual({ frameSideId: 2, confidence: 0.92 })
	})

	it('uses backend detections for a frame that was never opened', () => {
		expect(
			getQueenCellFinding(frame(), {
				1: { fileId: '5', detectedQueenCups: cups(0.8) },
			})
		).toEqual({ frameSideId: 1, confidence: 0.8 })
	})

	it('ignores backend detections of a replaced photo', () => {
		expect(
			getQueenCellFinding(frame({ fileId: 7, detectedQueenCups: [] }), {
				1: { fileId: '5', detectedQueenCups: cups(0.8) },
			})
		).toBeNull()
	})
})

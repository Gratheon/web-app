import { describe, expect, it } from 'vitest'

import type { Frame } from '@/models/frames'
import { parseHoneyKg } from '@/shared/honeyWeight'
import { getHarvestScope, summarizeFrameCells } from './scope'

const frame = (id: number, type = 'EMPTY_COMB') =>
	({ id, type, position: id, leftId: id * 10, rightId: id * 10 + 1 }) as Frame

const boxFrames = [frame(1), frame(2, 'FOUNDATION'), frame(3, 'FEEDER')]

describe('getHarvestScope', () => {
	const scopeOf = (overrides = {}) =>
		getHarvestScope({
			boxType: 'SUPER',
			hiveType: 'VERTICAL',
			boxFrames,
			selectedFrames: [],
			...overrides,
		})

	it('takes the whole section without feeders when nothing is selected', () => {
		const scope = scopeOf()
		expect(scope.wholeSection).toBe(true)
		expect(scope.frames.map(({ id }) => id)).toEqual([1, 2])
	})

	it('takes only selected frames', () => {
		const scope = scopeOf({ selectedFrames: [boxFrames[0], boxFrames[2]] })
		expect(scope).toEqual({ wholeSection: false, frames: [boxFrames[0]] })
	})

	it('never takes off the body of a horizontal hive, a nuc or a roof', () => {
		expect(scopeOf({ hiveType: 'HORIZONTAL' })).toBeNull()
		expect(scopeOf({ hiveType: 'NUCLEUS', boxType: 'DEEP' })).toBeNull()
		expect(scopeOf({ boxType: 'ROOF' })).toBeNull()
		expect(
			scopeOf({
				hiveType: 'HORIZONTAL',
				boxType: 'LARGE_HORIZONTAL_SECTION',
				selectedFrames: [boxFrames[0]],
			}).frames
		).toHaveLength(1)
	})

	it('is not available without comb', () => {
		expect(scopeOf({ boxFrames: [frame(3, 'FEEDER')] })).toBeNull()
		expect(scopeOf({ selectedFrames: [boxFrames[2]] })).toBeNull()
	})
})

describe('summarizeFrameCells', () => {
	it('estimates honey and finds brood only on analyzed frames', () => {
		const cells = [
			{ id: 10, honeyPercent: 100 },
			{ id: 11, honeyPercent: 50, cappedBroodPercent: 5 },
			null,
		]
		expect(summarizeFrameCells([frame(1), frame(2)], 'DEEP', cells)).toEqual({
			honeyKg: 2,
			analyzedFrames: 1,
			framesWithBrood: 1,
		})
	})
})

describe('parseHoneyKg', () => {
	it('accepts both decimal separators and rejects anything else', () => {
		expect(parseHoneyKg(' 12,5 ')).toBe(12.5)
		expect(parseHoneyKg('0')).toBe(0)
		expect(parseHoneyKg('')).toBeNull()
		for (const value of ['-1', 'abc', '1.2.3', '1e2', '1001']) {
			expect(parseHoneyKg(value)).toBeUndefined()
		}
	})
})

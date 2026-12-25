import { describe, expect, it } from 'vitest'

import { averageCellStats } from './lateCellStats'

describe('averageCellStats', () => {
	it('averages only the frame sides that are already analysed', () => {
		const stats = averageCellStats([
			{ cells: { honeyPercent: 40, broodPercent: 10 } },
			{ cells: { honeyPercent: 20, broodPercent: 0 } },
			{ cells: { honeyPercent: null, broodPercent: null } as any },
			{ cells: null },
		])

		expect(stats).toMatchObject({ honeyPercent: 30, broodPercent: 5 })
	})

	it('returns null until the first result arrives', () => {
		expect(averageCellStats([])).toBeNull()
		expect(
			averageCellStats([{ cells: { honeyPercent: null } as any }])
		).toBeNull()
	})
})

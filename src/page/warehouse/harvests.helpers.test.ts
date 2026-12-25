import { describe, expect, it } from 'vitest'

import {
	getHarvestsByHive,
	getHarvestTotals,
	getHarvestYears,
	type HoneyHarvest,
} from './harvests.helpers'

const harvest = (hiveId: string, harvestedOn: string, honeyKg: number | null) =>
	({
		id: `${hiveId}-${harvestedOn}`,
		hiveId,
		harvestedOn,
		honeyKg,
		frameCount: 4,
	}) as HoneyHarvest

const harvests = [
	harvest('1', '2026-08-01', null),
	harvest('1', '2026-06-20', 10.1),
	harvest('2', '2026-06-20', 12.2),
	harvest('2', '2025-07-01', 0),
]

describe('honey harvest totals', () => {
	it('sums weights and counts harvests that are not weighed', () => {
		expect(getHarvestTotals(harvests)).toEqual({
			honeyKg: 22.3,
			frameCount: 16,
			notWeighed: 1,
		})
	})

	it('lists years from the newest', () => {
		expect(getHarvestYears(harvests)).toEqual(['2026', '2025'])
	})

	it('puts the most productive hive first', () => {
		const byHive = getHarvestsByHive(harvests)
		expect(byHive.map(({ hive, honeyKg }) => [hive.hiveId, honeyKg])).toEqual([
			['2', 12.2],
			['1', 10.1],
		])
	})
})

import { describe, expect, it } from 'vitest'

import { calculateDailyBeeLoss } from './dailyBeeLoss'

// Dates without a time zone are local, so the tests pass in any zone
const at = (local: string) => new Date(local).toISOString()
const from = new Date('2026-06-01T10:00:00')
const to = new Date('2026-06-05T15:00:00')

const reading = (
	local: string,
	beesOut: number | null,
	beesIn: number | null
) => ({ time: at(local), beesOut, beesIn })

describe('calculateDailyBeeLoss', () => {
	it('sums all readings of a local day', () => {
		const result = calculateDailyBeeLoss(
			[
				reading('2026-06-03T00:00:00', 1, 0),
				reading('2026-06-02T09:00:00', 300, 50),
				reading('2026-06-02T23:59:00', 10, 200),
			],
			from,
			to
		)

		expect(result).toEqual([
			{
				time: new Date('2026-06-02T12:00:00').getTime() / 1000,
				beesOut: 310,
				beesIn: 250,
				loss: 60,
			},
			{
				time: new Date('2026-06-03T12:00:00').getTime() / 1000,
				beesOut: 1,
				beesIn: 0,
				loss: 1,
			},
		])
	})

	it('skips days that are not covered entirely', () => {
		const result = calculateDailyBeeLoss(
			[
				reading('2026-06-01T12:00:00', 100, 0),
				reading('2026-06-05T12:00:00', 100, 0),
			],
			from,
			to
		)

		expect(result).toEqual([])
	})

	it('reports no loss when more bees returned than left', () => {
		const [day] = calculateDailyBeeLoss(
			[reading('2026-06-02T12:00:00', 100, 140)],
			from,
			to
		)

		expect(day.loss).toBe(0)
	})

	it('ignores readings without one of the directions', () => {
		const metrics = [
			reading('2026-06-02T12:00:00', 100, null),
			reading('2026-06-02T13:00:00', null, 100),
		]

		expect(calculateDailyBeeLoss(metrics, from, to)).toEqual([])
		expect(calculateDailyBeeLoss(undefined, from, to)).toEqual([])
	})
})

import { describe, expect, it } from 'vitest'

import {
	buildComparison,
	changePerWeek,
	COMPARISON_METRICS,
	findOutliers,
	rateDifference,
	sortRows,
	summarize,
	toCSV,
	type MetricKey,
} from './comparison'

const metric = (key: MetricKey) =>
	COMPARISON_METRICS.find((m) => m.key === key)!
const toRows = (key: MetricKey, values: Array<number | null>) =>
	values.map((value, index) => ({
		hiveId: String(index + 1),
		values: { [key]: value } as any,
	}))
const day = (n: number, hour = 12) => new Date(2026, 5, n, hour)

const build = (input: Partial<Parameters<typeof buildComparison>[0]>) =>
	buildComparison({
		hives: [{ id: 1 }],
		populationByHive: {},
		weightDataByHive: {},
		temperatureDataByHive: {},
		entranceDataByHive: {},
		timeFrom: day(1, 0).toISOString(),
		timeTo: day(29, 0).toISOString(),
		...input,
	})[0]

describe('buildComparison', () => {
	it('has no values for a hive without data', () => {
		const { values } = build({})
		expect(Object.values(values).every((value) => value === null)).toBe(true)
	})

	it('ignores telemetry errors', () => {
		const failed = { 1: { data: { code: 'ERROR', message: 'failed' } } }
		const { values } = build({
			weightDataByHive: failed,
			temperatureDataByHive: failed,
			entranceDataByHive: failed,
		})
		expect(values.weight).toBeNull()
	})

	it('uses final bee counts of inspections inside the time range', () => {
		const { values } = build({
			populationByHive: {
				1: [
					{ date: new Date(2026, 3, 1), population: 90000 },
					{ date: day(1, 10), population: 500, inspectionId: 'a' },
					{ date: day(1, 11), population: 10000, inspectionId: 'a' },
					{
						date: day(15, 11),
						population: 14000,
						varroaMiteCount: 280,
						inspectionId: 'b',
					},
				],
			},
		})
		expect(values.beeCount).toBe(14000)
		expect(values.beeCountPerWeek).toBe(2000)
		expect(values.mitesPer100).toBe(2)
	})

	it('compares weight, temperature and flights', () => {
		const { values } = build({
			weightDataByHive: {
				1: {
					data: {
						metrics: [
							{ t: day(15).toISOString(), v: 34 },
							{ t: day(1).toISOString(), v: 30 },
							{ t: day(16).toISOString(), v: null },
						],
					},
				},
			},
			temperatureDataByHive: {
				1: {
					data: {
						metrics: [
							{ t: day(1).toISOString(), v: 34 },
							{ t: day(2).toISOString(), v: 36 },
						],
					},
				},
			},
			entranceDataByHive: {
				1: {
					data: {
						metrics: [
							{ time: day(2).toISOString(), beesOut: 100, beesIn: 90 },
							{ time: day(3).toISOString(), beesOut: 300, beesIn: 310 },
						],
					},
				},
			},
		})
		expect(values.weight).toBe(34)
		expect(values.weightPerWeek).toBe(2)
		expect(values.temperature).toBe(35)
		expect(values.foragersPerDay).toBe(200)
		expect(values.lostPercent).toBe(2.5)
	})

	it('counts inspections and treatments of this hive in the time range', () => {
		const { values } = build({
			hives: [
				{
					id: 1,
					family: {
						treatments: [
							{ hiveId: '1', added: day(5).toISOString() },
							{ hiveId: '1', added: '2020-01-01T00:00:00Z' },
							{ hiveId: '2', added: day(5).toISOString() },
						],
					},
				},
			],
			inspections: [{ source: { hiveId: '1' } }, { source: { hiveId: '2' } }],
		})
		expect(values.treatments).toBe(1)
		expect(values.inspections).toBe(1)
	})
})

describe('changePerWeek', () => {
	it('is unknown for less than 3 days', () => {
		const time = day(1).getTime()
		expect(
			changePerWeek([
				{ time, value: 1 },
				{ time: day(3).getTime(), value: 9 },
			])
		).toBeNull()
	})
})

describe('summarize', () => {
	it('skips hives without data', () => {
		expect(summarize(toRows('weight', [10, null, 20, 30]), 'weight')).toEqual({
			average: 20,
			min: 10,
			max: 30,
			deviation: 10,
		})
	})

	it('needs two hives', () => {
		expect(summarize(toRows('weight', [10, null]), 'weight')).toBeNull()
	})
})

describe('findOutliers', () => {
	it('finds an extreme hive among five', () => {
		const rows = toRows('weight', [30, 31, 32, 33, 12])
		expect(findOutliers(rows, metric('weight'))).toEqual({ 5: 'attention' })
	})

	it('knows in which direction a metric is good', () => {
		expect(
			findOutliers(toRows('weight', [30, 31, 32, 33, 60]), metric('weight'))
		).toEqual({ 5: 'good' })
		expect(
			findOutliers(
				toRows('mitesPer100', [0, 0, 0, 0, 4]),
				metric('mitesPer100')
			)
		).toEqual({ 5: 'attention' })
	})

	it('ignores negligible differences and too few hives', () => {
		expect(
			findOutliers(toRows('weight', [30, 30, 30, 30, 31]), metric('weight'))
		).toEqual({})
		expect(
			findOutliers(toRows('weight', [30, 30, 30, 90]), metric('weight'))
		).toEqual({})
	})
})

describe('rateDifference', () => {
	it.each([
		['weight', 5, 'better'],
		['weight', -5, 'worse'],
		['weight', 1, null],
		['mitesPer100', 2, 'worse'],
		['temperature', 9, null],
		['treatments', 3, null],
	] as const)('rates %s %d as %s', (key, difference, rating) => {
		expect(rateDifference(metric(key), difference)).toBe(rating)
	})
})

describe('sortRows', () => {
	it.each([
		[true, ['3', '1', '2']],
		[false, ['1', '3', '2']],
	])('keeps hives without data last, descending: %s', (descending, order) => {
		const rows = toRows('weight', [1, null, 3])
		expect(
			sortRows(rows, { key: 'weight', descending }).map((row) => row.hiveId)
		).toEqual(order)
	})
})

describe('toCSV', () => {
	it('quotes separators and leaves missing values empty', () => {
		expect(toCSV([['Anna, "A"', null, 1.5]])).toBe('"Anna, ""A""",,1.5')
	})
})

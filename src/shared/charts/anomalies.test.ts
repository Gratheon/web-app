import { describe, expect, it } from 'vitest'

import {
	buildAnomalyMarkers,
	findExplainingLog,
	needsAttention,
	type ExplainedAnomaly,
} from './anomalies'

const anomaly = (
	overrides: Partial<ExplainedAnomaly> = {}
): ExplainedAnomaly => ({
	id: '1',
	hiveId: '10',
	metricType: 'WEIGHT',
	kind: 'SUDDEN_LOSS',
	startedAt: '2026-06-10T12:00:00Z',
	changeValue: -2.3,
	feedback: null,
	log: null,
	...overrides,
})
const log = (action: string, createdAt: string) => ({
	action,
	title: action,
	createdAt,
})

describe('findExplainingLog', () => {
	it('picks the closest action that changes weight', () => {
		const closest = log('STRUCTURE_REMOVE', '2026-06-10T13:00:00Z')
		const logs = [
			log('INSPECTION', '2026-06-10T02:00:00Z'),
			closest,
			log('NOTE', '2026-06-10T12:00:00Z'),
		]
		expect(findExplainingLog(anomaly(), logs)).toBe(closest)
	})

	it('ignores notes and actions of other days', () => {
		const logs = [
			log('NOTE', '2026-06-10T12:00:00Z'),
			log('INSPECTION', '2026-06-11T00:01:00Z'),
		]
		expect(findExplainingLog(anomaly(), logs)).toBeNull()
	})
})

describe('needsAttention', () => {
	it.each([
		['unexplained loss', {}, true],
		['gradual loss', { kind: 'GRADUAL_LOSS' as const }, true],
		['gain', { kind: 'GAIN' as const, changeValue: 2 }, false],
		['temporary change', { kind: 'TEMPORARY' as const }, false],
		['has feedback', { feedback: 'SWARM' }, false],
		['is in the log', { log: log('INSPECTION', '') }, false],
	])('%s', (_, overrides, expected) => {
		expect(needsAttention(anomaly(overrides))).toBe(expected)
	})
})

describe('buildAnomalyMarkers', () => {
	const day = (date: string) => ({ time: Date.parse(date) / 1000 })
	const data = [day('2026-06-09'), day('2026-06-10'), day('2026-06-20')]

	it('puts markers on the point of the same day, sorted by time', () => {
		const markers = buildAnomalyMarkers(
			[
				anomaly({
					startedAt: '2026-06-20T01:00:00Z',
					changeValue: 3,
					kind: 'GAIN',
				}),
				anomaly(),
			],
			data
		)
		expect(markers).toMatchObject([
			{ time: data[1].time, shape: 'arrowDown', color: '#d32f2f' },
			{ time: data[2].time, shape: 'arrowUp', color: '#9e9e9e' },
		])
	})

	it('skips anomalies without readings of that day', () => {
		const outside = ['2026-06-01T00:00:00Z', '2026-06-15T00:00:00Z']
		expect(
			buildAnomalyMarkers(
				outside.map((startedAt) => anomaly({ startedAt })),
				data
			)
		).toEqual([])
	})
})

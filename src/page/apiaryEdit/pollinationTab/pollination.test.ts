import { afterEach, describe, expect, it, vi } from 'vitest'

import { CROPS, findCrop, isBlooming } from './crops'
import { buildFieldsUrl, loadFields, summarizeCrops } from './fields'
import { getInitialWeek, LAST_WEEK, weekToMonthDay } from './season'

const LAT = 58.33
const LNG = 26.6

function square(lat: number, lng: number) {
	const d = 0.001
	return {
		type: 'Polygon',
		coordinates: [
			[
				[lng - d, lat - d],
				[lng + d, lat - d],
				[lng + d, lat + d],
				[lng - d, lat + d],
				[lng - d, lat - d],
			],
		],
	}
}

function field(name: string | null, hectares: number, lat = LAT, lng = LNG) {
	return {
		type: 'Feature',
		geometry: square(lat, lng),
		properties: {
			pollu_id: 1,
			taotlusaasta: 2026,
			taotletud_kultuur: name,
			pindala_ha: hectares,
		},
	}
}

function mockPria(features: any[], ok = true) {
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => ({
			ok,
			status: ok ? 200 : 503,
			json: async () => ({ type: 'FeatureCollection', features }),
		}))
	)
}

afterEach(() => vi.unstubAllGlobals())

describe('findCrop', () => {
	it.each([
		['taliraps allakülvita', 'winter-rapeseed'],
		['suvirüps liblikõieliste allakülviga', 'spring-rapeseed'],
		['tatar allakülviga, v.a liblikõieliste allakülviga', 'buckwheat'],
		['muu põlduba', 'field-bean'],
		['punane ristik (ristikut 50-80%, teisi heintaimi 20-50%)', 'red-clover'],
		['ristik (100% ristikut), v.a punane, roosa ja valge ristik', 'legume-mix'],
		['liblikõieliste ja kõrreliste segu (30-80% liblikõielisi)', 'legume-mix'],
		[
			'N siduv heint. ja kõrreliste segu (N siduvaid heintaimi üle 50%, kõrrelisi heintaimi alla 50%)',
			'legume-mix',
		],
	])('recognizes "%s"', (name, id) => {
		expect(findCrop(name)?.id).toBe(id)
	})

	it.each([
		'talinisu liblikõieliste allakülviga',
		'muu valge peakapsas',
		'rohttaimed',
		'',
	])('ignores "%s"', (name) => {
		expect(findCrop(name)).toBeNull()
	})
})

describe('season', () => {
	it('covers the bloom of every crop', () => {
		const days = Array.from({ length: LAST_WEEK + 1 }, (_, week) =>
			weekToMonthDay(week)
		)
		expect(days[0]).toBe('04-01')
		expect(days.at(-1)).toBe('09-30')
		for (const crop of CROPS) {
			expect(days.some((day) => isBlooming(crop, day))).toBe(true)
		}
	})

	it('starts from the current week, or mid-June out of season', () => {
		expect(weekToMonthDay(getInitialWeek(new Date(2026, 6, 22)))).toBe('07-22')
		expect(weekToMonthDay(getInitialWeek(new Date(2026, 11, 25)))).toBe('06-17')
		expect(weekToMonthDay(getInitialWeek(new Date(2026, 1, 1)))).toBe('06-17')
	})

	it('includes both ends of a bloom period', () => {
		const rapeseed = findCrop('taliraps')!
		expect(isBlooming(rapeseed, '05-20')).toBe(false)
		expect(isBlooming(rapeseed, '05-21')).toBe(true)
		expect(isBlooming(rapeseed, '06-10')).toBe(true)
		expect(isBlooming(rapeseed, '06-11')).toBe(false)
	})
})

describe('fields', () => {
	it('does not request applicant names', () => {
		const params = new URL(buildFieldsUrl(LAT, LNG)).searchParams
		expect(params.get('propertyName')).toBe(
			'geom,pollu_id,taotlusaasta,taotletud_kultuur,pindala_ha'
		)
	})

	it('drops fields outside of the radius or without geometry', async () => {
		mockPria([
			field('taliraps', 5),
			field('taliraps', 7, LAT + 0.026, LNG + 0.05),
			{ ...field('taliraps', 9), geometry: null },
			field(null, 1),
		])
		const { features } = await loadFields(LAT, LNG)
		expect(features.map(({ properties }) => properties.hectares)).toEqual([
			5, 1,
		])
	})

	it('sums area per crop and puts blooming crops first', async () => {
		mockPria([
			field('valge mesikas (100% mesikat)', 50),
			field('taliraps allakülvita', 3),
			field('talirüps allakülvita', 4),
			field('talinisu allakülvita', 100),
		])
		const summary = summarizeCrops(await loadFields(LAT, LNG), '06-01')
		expect(
			summary.map(({ crop, hectares, blooming }) => [
				crop.id,
				hectares,
				blooming,
			])
		).toEqual([
			['winter-rapeseed', 7, true],
			['sweet-clover', 50, false],
		])
	})

	it('reports a failed request', async () => {
		mockPria([], false)
		await expect(loadFields(LAT, LNG)).rejects.toThrow('503')
	})
})

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
	DENMARK_CROPS,
	ESTONIA_CROPS,
	FRANCE_CROPS,
	LATVIA_CROPS,
	NETHERLANDS_CROPS,
} from './cropRules'
import { findCrop, getWikipediaUrl, isBlooming, type MonthDay } from './crops'
import {
	getBloomingHectares,
	getPeakHectares,
	loadFields,
	summarizeCrops,
} from './fields'
import { getHectares, type FieldGeometry } from './geometry'
import { findRegions, REGIONS } from './regions'
import {
	getInitialWeek,
	getMonthTicks,
	LAST_WEEK,
	weekToMonthDay,
} from './season'

const TARTU = [58.33, 26.6] as const
const VALGA = [57.78, 26.03] as const
const JUTLAND = [56.2, 9.5] as const
const FLEVOLAND = [52.52, 5.63] as const
const BEAUCE = [48.3, 1.5] as const

function square(lat: number, lng: number, d = 0.001): FieldGeometry {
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

function pria(
	name: string | null,
	hectares: number,
	[lat, lng]: readonly [number, number] = TARTU
) {
	return {
		geometry: square(lat, lng),
		properties: {
			taotlusaasta: 2026,
			taotletud_kultuur: name,
			pindala_ha: hectares,
		},
	}
}

/** Answers by a part of the URL, a number means a failed status */
function mockServices(answers: Record<string, unknown>) {
	const urls: string[] = []
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string) => {
			urls.push(decodeURIComponent(url))
			const key = Object.keys(answers).find((part) => url.includes(part))
			const answer = key === undefined ? 404 : answers[key]
			return typeof answer === 'number'
				? { ok: false, status: answer }
				: { ok: true, status: 200, json: async () => answer }
		})
	)
	return urls
}

function load([lat, lng]: readonly [number, number]) {
	return loadFields(findRegions(lat, lng), lat, lng)
}

afterEach(() => vi.unstubAllGlobals())

describe('findCrop', () => {
	it.each([
		[ESTONIA_CROPS, 'taliraps allakülvita', 'winterRapeseed'],
		[ESTONIA_CROPS, 'suvirüps liblikõieliste allakülviga', 'springRapeseed'],
		[
			ESTONIA_CROPS,
			'tatar allakülviga, v.a liblikõieliste allakülviga',
			'buckwheat',
		],
		[ESTONIA_CROPS, 'muu põlduba', 'fieldBean'],
		[
			ESTONIA_CROPS,
			'punane ristik (ristikut 50-80%, teisi heintaimi 20-50%)',
			'redClover',
		],
		[
			ESTONIA_CROPS,
			'ristik (100% ristikut), v.a punane, roosa ja valge ristik',
			'legumeMix',
		],
		[
			ESTONIA_CROPS,
			'N siduv heint. ja kõrreliste segu (N siduvaid heintaimi üle 50%, kõrrelisi heintaimi alla 50%)',
			'legumeMix',
		],
		[LATVIA_CROPS, 'Rapsis, ziemas', 'winterRapeseed'],
		[LATVIA_CROPS, 'Rapsis, vasaras', 'springRapeseed'],
		[LATVIA_CROPS, 'Griķi ar tauriņziežu pasēju', 'buckwheat'],
		[
			LATVIA_CROPS,
			'Lauka (sīksēklu, vidēji rupju sēklu, rupjsēklu) pupas, t. sk. cūku (dārza) pupas',
			'fieldBean',
		],
		[
			LATVIA_CROPS,
			'Aramzemē sētu stiebrzāļu un tauriņziežu maisījums, kurā tauriņzieži > 50 %',
			'legumeMix',
		],
		[DENMARK_CROPS, 'Vinterraps', 'winterRapeseed'],
		[DENMARK_CROPS, 'Kløverfrø', 'legumeMix'],
		[DENMARK_CROPS, 'Kløvergræs, over 50% kløver (omdrift)', 'legumeMix'],
		[
			DENMARK_CROPS,
			'Permanent græs og kløvergræs uden norm, over 50 % kløver',
			'legumeMix',
		],
		[
			DENMARK_CROPS,
			'Lucernegræs, over 25% græs til slæt inkl. eget foder',
			'lucerne',
		],
		[DENMARK_CROPS, 'Bestøverbrak', 'flowerMix'],
		[NETHERLANDS_CROPS, 'Koolzaad, winter (incl. boterzaad)', 'winterRapeseed'],
		[NETHERLANDS_CROPS, 'Klaver, rode, klaverzaad', 'redClover'],
		[
			NETHERLANDS_CROPS,
			'Peren. Aangeplant voorafgaande aan lopende seizoen.',
			'pear',
		],
		[
			NETHERLANDS_CROPS,
			'Bonen, veld- (onder andere duiven-, paarden-, wierbonen)',
			'fieldBean',
		],
		[FRANCE_CROPS, 'CZH', 'winterRapeseed'],
		[FRANCE_CROPS, 'TRN', 'sunflower'],
	])('recognizes the crop in %#: "%s"', (rules, name, id) => {
		expect(findCrop(rules, name)?.id).toBe(id)
	})

	it.each([
		[ESTONIA_CROPS, 'talinisu liblikõieliste allakülviga'],
		[ESTONIA_CROPS, 'muu valge peakapsas'],
		[ESTONIA_CROPS, ''],
		[LATVIA_CROPS, 'Auzas ar stiebrzāļu vai tauriņziežu pasēju'],
		[LATVIA_CROPS, 'Zirņi ar stiebrzāļu pasēju vai tauriņziežu pasēju'],
		[DENMARK_CROPS, 'Græs med kløver/lucerne, under 50 % bælgpl. (omdrift)'],
		[
			DENMARK_CROPS,
			'Permanent græs og kløvergræs uden norm, under 50 % kløver',
		],
		[DENMARK_CROPS, 'Græs uden kløvergræs (omdrift)'],
		[NETHERLANDS_CROPS, 'Bonen, bruine-'],
		[FRANCE_CROPS, 'BTH'],
	])('ignores a crop without nectar in %#', (rules, name) => {
		expect(findCrop(rules, name)).toBeNull()
	})
})

describe('getWikipediaUrl', () => {
	const redClover = findCrop(ESTONIA_CROPS, 'punane ristik')!
	const base = 'https://www.wikidata.org/wiki/Special:GoToLinkedPage'

	it('prefers the language of the user and falls back to English', () => {
		expect(getWikipediaUrl(redClover, 'ru')).toBe(
			`${base}/ruwiki,enwiki/Q156635`
		)
		expect(getWikipediaUrl(redClover, 'en')).toBe(`${base}/enwiki/Q156635`)
	})
})

describe('season', () => {
	const days = Array.from({ length: LAST_WEEK + 1 }, (_, week) =>
		weekToMonthDay(week)
	)

	it('covers the bloom of every crop in every country', () => {
		expect(days[0]).toBe('03-01')
		expect(days.at(-1)).toBe('09-27')
		for (const { id, crops } of REGIONS) {
			for (const { crop, from, to } of crops) {
				expect(
					days.some((day) => from <= day && day <= to),
					`${id} ${crop}`
				).toBe(true)
			}
		}
	})

	it('starts from the current week, or mid-June out of season', () => {
		const start = (month: number, date: number) =>
			weekToMonthDay(getInitialWeek(new Date(2026, month - 1, date)))
		expect(start(7, 21)).toBe('07-19')
		expect(start(9, 30)).toBe('09-27')
		expect(start(12, 25)).toBe('06-14')
		expect(start(2, 1)).toBe('06-14')
	})

	it('includes both ends of a bloom period', () => {
		const rapeseed = findCrop(ESTONIA_CROPS, 'taliraps')!
		const blooming = (day: MonthDay) => isBlooming(rapeseed, day)
		expect(
			(['05-20', '05-21', '06-10', '06-11'] as MonthDay[]).map(blooming)
		).toEqual([false, true, true, false])
	})
})

describe('getMonthTicks', () => {
	it('marks the first day of every month from March to September', () => {
		const ticks = getMonthTicks()
		expect(ticks.map(({ date }) => date.toISOString().slice(5, 10))).toEqual([
			'03-01',
			'04-01',
			'05-01',
			'06-01',
			'07-01',
			'08-01',
			'09-01',
		])
		expect(ticks[0].week).toBe(0)
		expect(ticks[1].week).toBeCloseTo(31 / 7)
	})
})

describe('bloom area', () => {
	const summary = [
		{ id: 'a', from: '05-10', to: '06-10', hectares: 7 },
		{ id: 'b', from: '06-01', to: '07-31', hectares: 50 },
		{ id: 'c', from: '08-10', to: '08-31', hectares: 20 },
	].map(({ hectares, ...crop }) => ({
		crop,
		hectares,
		blooming: false,
	})) as unknown as Parameters<typeof getPeakHectares>[0]

	it('sums only the crops in bloom', () => {
		expect(getBloomingHectares(summary, '03-29')).toBe(0)
		expect(getBloomingHectares(summary, '06-05')).toBe(57)
		expect(getBloomingHectares(summary, '08-15')).toBe(20)
	})

	it('finds the season peak where bloom periods overlap', () => {
		expect(getPeakHectares(summary)).toBe(57)
		expect(getPeakHectares([])).toBe(0)
	})
})

describe('regions', () => {
	it.each([
		['Tartu', TARTU, ['EE']],
		['Valga', VALGA, ['EE', 'LV']],
		['Jutland', JUTLAND, ['DK']],
		['Flevoland', FLEVOLAND, ['NL']],
		['Beauce', BEAUCE, ['FR']],
		['Helsinki', [60.2, 24.9], []],
		['unset coordinates', [0, 0], []],
	] as const)('finds services for %s', (_, [lat, lng], ids) => {
		expect(findRegions(lat, lng).map(({ id }) => id)).toEqual(ids)
	})
})

describe('loadFields', () => {
	it('does not request names of farmers in Estonia', async () => {
		const urls = mockServices({ pria: { features: [] } })
		await load(TARTU)
		expect(urls[0]).toContain(
			'propertyName=geom,taotlusaasta,taotletud_kultuur,pindala_ha&'
		)
	})

	it('drops fields outside of the radius or without geometry', async () => {
		mockServices({
			pria: {
				features: [
					pria('taliraps', 5),
					pria('taliraps', 7, [TARTU[0] + 0.026, TARTU[1] + 0.05]),
					{ ...pria('taliraps', 9), geometry: null },
					pria(null, 1),
				],
			},
		})
		const { fields, year } = await load(TARTU)
		expect(
			fields.features.map(({ properties }) => properties.hectares)
		).toEqual([5, 1])
		expect(year).toBe(2026)
	})

	it('joins both countries at a border and names only used sources', async () => {
		const latvian = {
			geometry: square(...VALGA),
			properties: {
				PERIOD_CODE: '2025',
				PRODUCT_DESCRIPTION: 'Rapsis, ziemas',
				AREA_DECLARED: 2,
			},
		}
		mockServices({
			pria: { features: [pria('taliraps', 3, VALGA)] },
			lad: { features: [latvian] },
		})
		const both = await load(VALGA)
		expect(summarizeCrops(both.fields, '06-01')).toMatchObject([
			{ crop: { id: 'winterRapeseed' }, hectares: 5, blooming: true },
		])
		expect(both.year).toBe(2026)
		expect(both.attributions).toHaveLength(2)

		mockServices({ pria: { features: [] }, lad: { features: [latvian] } })
		expect((await load(VALGA)).attributions).toEqual([
			'Lauku atbalsta dienests',
		])
	})

	it('fails only when there is nothing to show', async () => {
		mockServices({ pria: { features: [pria('taliraps', 3, VALGA)] }, lad: 503 })
		expect((await load(VALGA)).fields.features).toHaveLength(1)

		mockServices({ pria: { features: [] }, lad: 503 })
		await expect(load(VALGA)).rejects.toThrow('503')
	})

	it('takes the newest Danish field layer', async () => {
		const urls = mockServices({
			'MapServer?f=json': {
				layers: [
					{ id: 1, name: 'Markblokke 2027' },
					{ id: 9, name: 'Marker 2025' },
					{ id: 7, name: 'Marker 2026' },
				],
			},
			'MapServer/7/query': {
				features: [
					{
						geometry: square(...JUTLAND),
						properties: { Afgroede: 'Hestebønner', IMK_areal: 8.9 },
					},
				],
			},
		})
		const { fields, year } = await load(JUTLAND)
		expect(year).toBe(2026)
		expect(fields.features[0].properties.crop?.id).toBe('fieldBean')
		expect(urls[1]).toContain('outFields=Afgroede,IMK_areal&')
	})

	it('reads all Dutch pages and skips landscape elements', async () => {
		const dutch = (gewas: string, category: string) => ({
			geometry: square(...FLEVOLAND),
			properties: { gewas, category, jaar: 2025 },
		})
		mockServices({
			'limit=1000': {
				features: [
					dutch('Sloot', 'Landschapselement'),
					dutch('Luzerne', 'Bouwland'),
				],
				links: [{ rel: 'next', href: 'https://api.pdok.nl/page2' }],
			},
			page2: { features: [dutch('Boekweit', 'Bouwland')], links: [] },
		})
		const { fields } = await load(FLEVOLAND)
		expect(
			fields.features.map(({ properties }) => properties.crop?.id)
		).toEqual(['lucerne', 'buckwheat'])
		expect(fields.features[0].properties.hectares).toBeCloseTo(3.02, 1)
	})

	it('shows French crop names instead of codes', async () => {
		mockServices({
			parcelles_graphiques: {
				features: [
					{
						geometry: square(...BEAUCE),
						properties: { code_cultu: 'CZH', surf_parc: 4 },
					},
				],
			},
			codes_cultures: {
				features: [
					{
						geometry: null,
						properties: {
							code_culture: 'CZH',
							libelle_culture: 'Colza d’hiver',
						},
					},
				],
			},
		})
		const { fields, year } = await load(BEAUCE)
		expect(fields.features[0].properties).toMatchObject({
			declaredName: 'Colza d’hiver',
			crop: { id: 'winterRapeseed', from: '03-15' },
		})
		expect(year).toBeUndefined()
	})
})

describe('summarizeCrops', () => {
	it('sums area per crop and puts blooming crops first', async () => {
		mockServices({
			pria: {
				features: [
					pria('valge mesikas (100% mesikat)', 50),
					pria('taliraps allakülvita', 3),
					pria('talirüps allakülvita', 4),
					pria('talinisu allakülvita', 100),
				],
			},
		})
		const { fields } = await load(TARTU)
		expect(
			summarizeCrops(fields, '06-01').map(({ crop, hectares, blooming }) => [
				crop.id,
				hectares,
				blooming,
			])
		).toEqual([
			['winterRapeseed', 7, true],
			['sweetClover', 50, false],
		])
	})
})

describe('getHectares', () => {
	it('subtracts holes', () => {
		const outer = square(52, 5, 0.002).coordinates[0]
		const hole = square(52, 5, 0.001).coordinates[0]
		const full = getHectares({
			type: 'Polygon',
			coordinates: [outer],
		} as FieldGeometry)
		const withHole = getHectares({
			type: 'Polygon',
			coordinates: [outer, hole],
		} as FieldGeometry)
		expect(withHole / full).toBeCloseTo(0.75, 3)
	})
})

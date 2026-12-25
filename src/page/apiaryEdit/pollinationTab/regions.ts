import {
	DENMARK_CROPS,
	ESTONIA_CROPS,
	FRANCE_CROPS,
	LATVIA_CROPS,
	NETHERLANDS_CROPS,
} from './cropRules'
import type { CropRule } from './crops'
import { getHectares, type Bounds, type FieldGeometry } from './geometry'

export type DeclaredField = {
	geometry: FieldGeometry | null
	declaredName: string
	/** Value for crop rules when it differs from the name */
	code?: string
	hectares: number
	/** Missing when the service does not report it */
	year?: number
}

export type Region = {
	id: string
	/** Rough box, may include parts of neighbour countries */
	area: Bounds
	attribution: string
	crops: CropRule[]
	load: (bounds: Bounds, signal?: AbortSignal) => Promise<DeclaredField[]>
}

type Collection<Properties> = {
	features: { geometry: FieldGeometry | null; properties: Properties }[]
	links?: { rel: string; href: string }[]
}

// Farmers' names and registration numbers are present in some services,
// so every request lists the attributes it needs.

const MAX_FIELDS = '5000'

async function getJson<Result>(
	url: string,
	signal?: AbortSignal
): Promise<Result> {
	const response = await fetch(url, { signal })
	if (!response.ok) {
		throw new Error(
			`Field map service ${new URL(url).hostname} returned status ${
				response.status
			}`
		)
	}
	return response.json()
}

function buildWfsUrl(baseUrl: string, params: Record<string, string>) {
	return `${baseUrl}?${new URLSearchParams({
		service: 'WFS',
		version: '2.0.0',
		request: 'GetFeature',
		outputFormat: 'application/json',
		srsName: 'EPSG:4326',
		...params,
	})}`
}

function toWfsBbox({ south, west, north, east }: Bounds) {
	return `${south},${west},${north},${east},urn:ogc:def:crs:EPSG::4326`
}

async function loadEstonia(bounds: Bounds, signal?: AbortSignal) {
	const { features } = await getJson<
		Collection<{
			taotlusaasta: number
			taotletud_kultuur: string | null
			pindala_ha: number | null
		}>
	>(
		buildWfsUrl('https://kls.pria.ee/geoserver/pria_avalik/wfs', {
			typeNames: 'pria_avalik:pria_pollud',
			propertyName: 'geom,taotlusaasta,taotletud_kultuur,pindala_ha',
			bbox: toWfsBbox(bounds),
		}),
		signal
	)
	return features.map(({ geometry, properties }) => ({
		geometry,
		declaredName: properties.taotletud_kultuur ?? '',
		hectares: properties.pindala_ha ?? 0,
		year: properties.taotlusaasta,
	}))
}

async function loadLatvia(bounds: Bounds, signal?: AbortSignal) {
	const { features } = await getJson<
		Collection<{
			PERIOD_CODE: string
			PRODUCT_DESCRIPTION: string | null
			AREA_DECLARED: number | null
		}>
	>(
		buildWfsUrl(
			'https://karte.lad.gov.lv/arcgis/services/lauki/MapServer/WFSServer',
			{
				typeNames: 'lauki:Lauki',
				outputFormat: 'GEOJSON',
				propertyName: 'SHAPE,PERIOD_CODE,PRODUCT_DESCRIPTION,AREA_DECLARED',
				count: MAX_FIELDS,
				bbox: toWfsBbox(bounds),
			}
		),
		signal
	)
	return features.map(({ geometry, properties }) => ({
		geometry,
		declaredName: properties.PRODUCT_DESCRIPTION ?? '',
		hectares: properties.AREA_DECLARED ?? 0,
		year: +properties.PERIOD_CODE,
	}))
}

const DENMARK_URL =
	'https://kort.vd.dk/server/rest/services/Grunddata/Marker_og_Markblokke/MapServer'

async function loadDenmark(bounds: Bounds, signal?: AbortSignal) {
	// Each year is a separate layer, and layer ids shift when a year is added
	const { layers } = await getJson<{ layers: { id: number; name: string }[] }>(
		`${DENMARK_URL}?f=json`,
		signal
	)
	const [latest] = layers
		.flatMap(({ id, name }) => {
			const year = name.match(/^Marker (\d{4})$/)?.[1]
			return year ? [{ id, year: +year }] : []
		})
		.sort((a, b) => b.year - a.year)
	if (!latest) throw new Error('Danish field map has no field layer')

	const { features } = await getJson<
		Collection<{ Afgroede: string | null; IMK_areal: number | null }>
	>(
		`${DENMARK_URL}/${latest.id}/query?${new URLSearchParams({
			f: 'geojson',
			geometry: `${bounds.west},${bounds.south},${bounds.east},${bounds.north}`,
			geometryType: 'esriGeometryEnvelope',
			inSR: '4326',
			outSR: '4326',
			outFields: 'Afgroede,IMK_areal',
			geometryPrecision: '5',
		})}`,
		signal
	)
	return features.map(({ geometry, properties }) => ({
		geometry,
		declaredName: properties.Afgroede ?? '',
		hectares: properties.IMK_areal ?? 0,
		year: latest.year,
	}))
}

const NETHERLANDS_MAX_PAGES = 20

async function loadNetherlands(bounds: Bounds, signal?: AbortSignal) {
	const fields: DeclaredField[] = []
	let url: string | undefined =
		`https://api.pdok.nl/rvo/gewaspercelen/ogc/v1/collections/brpgewas/items?${new URLSearchParams(
			{
				f: 'json',
				limit: '1000',
				bbox: `${bounds.west},${bounds.south},${bounds.east},${bounds.north}`,
			}
		)}`

	for (let page = 0; url && page < NETHERLANDS_MAX_PAGES; page++) {
		const {
			features,
			links,
		}: Collection<{
			category: string
			gewas: string
			jaar: number
		}> = await getJson(url, signal)

		for (const { geometry, properties } of features) {
			// Ditches, hedges and the like are declared together with fields
			if (!geometry || properties.category === 'Landschapselement') continue
			fields.push({
				geometry,
				declaredName: properties.gewas,
				hectares: getHectares(geometry),
				year: properties.jaar,
			})
		}
		url = links?.find(({ rel }) => rel === 'next')?.href
	}
	return fields
}

async function loadFrance(bounds: Bounds, signal?: AbortSignal) {
	const baseUrl = 'https://data.geopf.fr/wfs/ows'
	const [parcels, codes] = await Promise.all([
		getJson<Collection<{ code_cultu: string; surf_parc: number | null }>>(
			buildWfsUrl(baseUrl, {
				typeNames: 'RPG.LATEST:parcelles_graphiques',
				propertyName: 'geom,code_cultu,surf_parc',
				count: MAX_FIELDS,
				bbox: toWfsBbox(bounds),
			}),
			signal
		),
		getJson<Collection<{ code_culture: string; libelle_culture: string }>>(
			buildWfsUrl(baseUrl, {
				typeNames: 'RPG.LATEST:codes_cultures',
				propertyName: 'code_culture,libelle_culture',
			}),
			signal
		),
	])
	const names = new Map(
		codes.features.map(({ properties }) => [
			properties.code_culture,
			properties.libelle_culture,
		])
	)
	return parcels.features.map(({ geometry, properties }) => ({
		geometry,
		code: properties.code_cultu,
		declaredName: names.get(properties.code_cultu) ?? properties.code_cultu,
		hectares: properties.surf_parc ?? 0,
	}))
}

export const REGIONS: Region[] = [
	{
		id: 'EE',
		area: { south: 57.5, west: 21.7, north: 59.8, east: 28.3 },
		attribution: 'PRIA (CC BY-SA 3.0)',
		crops: ESTONIA_CROPS,
		load: loadEstonia,
	},
	{
		id: 'LV',
		area: { south: 55.6, west: 20.9, north: 58.1, east: 28.3 },
		attribution: 'Lauku atbalsta dienests',
		crops: LATVIA_CROPS,
		load: loadLatvia,
	},
	{
		id: 'DK',
		area: { south: 54.5, west: 8, north: 57.8, east: 15.3 },
		attribution: 'Landbrugsstyrelsen (CC0)',
		crops: DENMARK_CROPS,
		load: loadDenmark,
	},
	{
		id: 'NL',
		area: { south: 50.7, west: 3.3, north: 53.6, east: 7.3 },
		attribution: 'RVO',
		crops: NETHERLANDS_CROPS,
		load: loadNetherlands,
	},
	{
		id: 'FR',
		area: { south: 41.3, west: -5.2, north: 51.1, east: 9.7 },
		attribution: 'IGN / ASP, RPG (Licence Ouverte)',
		crops: FRANCE_CROPS,
		load: loadFrance,
	},
]

/** Several regions are returned near borders */
export function findRegions(lat: number, lng: number): Region[] {
	return REGIONS.filter(
		({ area }) =>
			lat >= area.south &&
			lat <= area.north &&
			lng >= area.west &&
			lng <= area.east
	)
}

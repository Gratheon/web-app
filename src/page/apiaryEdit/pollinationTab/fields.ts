import { findCrop, isBlooming, type Crop, type MonthDay } from './crops'

export const RADIUS_METERS = 3000

const METERS_PER_DEGREE = 111_320
const PRIA_WFS_URL = 'https://kls.pria.ee/geoserver/pria_avalik/wfs'

type PriaProperties = {
	pollu_id: number
	taotlusaasta: number
	taotletud_kultuur: string | null
	pindala_ha: number | null
}

export type FieldProperties = {
	id: number
	year: number
	declaredName: string
	hectares: number
	crop: Crop | null
}

type Position = [lng: number, lat: number]
type FieldGeometry =
	| { type: 'Polygon'; coordinates: Position[][] }
	| { type: 'MultiPolygon'; coordinates: Position[][][] }

type FeatureCollection<Geometry, Properties> = {
	type: 'FeatureCollection'
	features: { type: 'Feature'; geometry: Geometry; properties: Properties }[]
}
export type Fields = FeatureCollection<FieldGeometry, FieldProperties>

export function buildFieldsUrl(lat: number, lng: number): string {
	const dLat = RADIUS_METERS / METERS_PER_DEGREE
	const dLng = dLat / Math.cos((lat * Math.PI) / 180)
	const bbox = [lat - dLat, lng - dLng, lat + dLat, lng + dLng]
		.map((value) => value.toFixed(5))
		.join(',')

	return `${PRIA_WFS_URL}?${new URLSearchParams({
		service: 'WFS',
		version: '2.0.0',
		request: 'GetFeature',
		typeNames: 'pria_avalik:pria_pollud',
		outputFormat: 'application/json',
		srsName: 'EPSG:4326',
		// The layer also has applicant names, which must not be requested
		propertyName: 'geom,pollu_id,taotlusaasta,taotletud_kultuur,pindala_ha',
		bbox: `${bbox},urn:ogc:def:crs:EPSG::4326`,
	})}`
}

function isInRadius(geometry: FieldGeometry, lat: number, lng: number) {
	const outerRings =
		geometry.type === 'Polygon'
			? [geometry.coordinates[0]]
			: geometry.coordinates.map((polygon) => polygon[0])
	const points = outerRings.flat()
	const lngs = points.map((point) => point[0])
	const lats = points.map((point) => point[1])
	const centerLng = (Math.min(...lngs) + Math.max(...lngs)) / 2
	const centerLat = (Math.min(...lats) + Math.max(...lats)) / 2

	const y = (centerLat - lat) * METERS_PER_DEGREE
	const x =
		(centerLng - lng) * METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180)
	return Math.hypot(x, y) <= RADIUS_METERS
}

/** Loads fields whose center is within the foraging radius */
export async function loadFields(
	lat: number,
	lng: number,
	signal?: AbortSignal
): Promise<Fields> {
	const response = await fetch(buildFieldsUrl(lat, lng), { signal })
	if (!response.ok) {
		throw new Error(`PRIA field map returned status ${response.status}`)
	}
	const data: FeatureCollection<FieldGeometry | null, PriaProperties> =
		await response.json()

	return {
		type: 'FeatureCollection',
		features: data.features.flatMap(({ geometry, properties }) => {
			if (!geometry || !isInRadius(geometry, lat, lng)) return []
			const declaredName = properties.taotletud_kultuur ?? ''
			return [
				{
					type: 'Feature' as const,
					geometry,
					properties: {
						id: properties.pollu_id,
						year: properties.taotlusaasta,
						declaredName,
						hectares: properties.pindala_ha ?? 0,
						crop: findCrop(declaredName),
					},
				},
			]
		}),
	}
}

export type CropSummary = { crop: Crop; hectares: number; blooming: boolean }

/** Nectar crops around the apiary: blooming first, then by area */
export function summarizeCrops(fields: Fields, day: MonthDay): CropSummary[] {
	const summaries = new Map<string, CropSummary>()
	for (const { properties } of fields.features) {
		const { crop, hectares } = properties
		if (!crop) continue
		const summary = summaries.get(crop.id)
		if (summary) {
			summary.hectares += hectares
		} else {
			summaries.set(crop.id, {
				crop,
				hectares,
				blooming: isBlooming(crop, day),
			})
		}
	}
	return [...summaries.values()].sort(
		(a, b) => Number(b.blooming) - Number(a.blooming) || b.hectares - a.hectares
	)
}

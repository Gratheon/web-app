export const RADIUS_METERS = 3000

const METERS_PER_DEGREE = 111_320

export type Position = [lng: number, lat: number]
export type FieldGeometry =
	| { type: 'Polygon'; coordinates: Position[][] }
	| { type: 'MultiPolygon'; coordinates: Position[][][] }

export type Bounds = {
	south: number
	west: number
	north: number
	east: number
}

function metersPerDegreeLng(lat: number) {
	return METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180)
}

function getPolygons(geometry: FieldGeometry): Position[][][] {
	return geometry.type === 'Polygon'
		? [geometry.coordinates]
		: geometry.coordinates
}

/** Box around the foraging radius */
export function getBounds(lat: number, lng: number): Bounds {
	const dLat = RADIUS_METERS / METERS_PER_DEGREE
	const dLng = RADIUS_METERS / metersPerDegreeLng(lat)
	const round = (value: number) => +value.toFixed(5)
	return {
		south: round(lat - dLat),
		west: round(lng - dLng),
		north: round(lat + dLat),
		east: round(lng + dLng),
	}
}

/** Whether the field center is within the foraging radius */
export function isInRadius(geometry: FieldGeometry, lat: number, lng: number) {
	const points = getPolygons(geometry).flatMap((rings) => rings[0])
	const lngs = points.map((point) => point[0])
	const lats = points.map((point) => point[1])
	const centerLng = (Math.min(...lngs) + Math.max(...lngs)) / 2
	const centerLat = (Math.min(...lats) + Math.max(...lats)) / 2

	return (
		Math.hypot(
			(centerLng - lng) * metersPerDegreeLng(lat),
			(centerLat - lat) * METERS_PER_DEGREE
		) <= RADIUS_METERS
	)
}

function getRingArea(ring: Position[]) {
	const [originLng, originLat] = ring[0]
	const scaleX = metersPerDegreeLng(originLat)
	let doubled = 0
	for (let i = 1; i < ring.length; i++) {
		const x1 = (ring[i - 1][0] - originLng) * scaleX
		const y1 = (ring[i - 1][1] - originLat) * METERS_PER_DEGREE
		const x2 = (ring[i][0] - originLng) * scaleX
		const y2 = (ring[i][1] - originLat) * METERS_PER_DEGREE
		doubled += x1 * y2 - x2 * y1
	}
	return Math.abs(doubled) / 2
}

/** Area without holes, flat approximation is enough for a single field */
export function getHectares(geometry: FieldGeometry): number {
	const squareMeters = getPolygons(geometry).reduce(
		(total, [outer, ...holes]) =>
			total +
			getRingArea(outer) -
			holes.reduce((sum, hole) => sum + getRingArea(hole), 0),
		0
	)
	return squareMeters / 10_000
}

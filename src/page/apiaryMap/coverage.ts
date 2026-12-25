export type Point = { lat: number; lng: number }

const EARTH_RADIUS_KM = 6371
const RAYS = 360
const toRad = (degrees: number) => (degrees * Math.PI) / 180

/** Coordinates come as strings, "0" means that the location was never set. */
export function parseLocation(apiary: {
	lat?: string | null
	lng?: string | null
}): Point | null {
	const lat = parseFloat(apiary.lat ?? '')
	const lng = parseFloat(apiary.lng ?? '')
	if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
	if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
	if (lat === 0 && lng === 0) return null
	return { lat, lng }
}

export function distanceKm(a: Point, b: Point) {
	const sinLat = Math.sin(toRad(b.lat - a.lat) / 2)
	const sinLng = Math.sin(toRad(b.lng - a.lng) / 2)
	const h =
		sinLat ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng ** 2
	return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

function bearing(from: Point, to: Point) {
	const lng = toRad(to.lng - from.lng)
	const lat1 = toRad(from.lat)
	const lat2 = toRad(to.lat)
	return Math.atan2(
		Math.sin(lng) * Math.cos(lat2),
		Math.cos(lat1) * Math.sin(lat2) -
			Math.sin(lat1) * Math.cos(lat2) * Math.cos(lng)
	)
}

/**
 * Area covered by at least one circle, and the share of the circles' total area
 * that is lost because they overlap.
 *
 * Every covered spot is counted for its nearest apiary only. Seen from an apiary,
 * a ray in some direction leaves its zone at the circle edge or halfway to
 * a neighbour, whichever comes first.
 */
export function getCoverage(points: Point[], radiusKm: number) {
	let areaKm2 = 0
	points.forEach((point, index) => {
		const neighbours: { distance: number; angle: number }[] = []
		for (let other = 0; other < points.length; other++) {
			if (other === index) continue
			const distance = distanceKm(point, points[other])
			if (distance < 0.001) {
				// Same spot: count it once, for the first apiary
				if (other < index) return
				continue
			}
			if (distance < 2 * radiusKm) {
				neighbours.push({ distance, angle: bearing(point, points[other]) })
			}
		}

		for (let ray = 0; ray < RAYS; ray++) {
			const angle = (2 * Math.PI * ray) / RAYS
			let reach = radiusKm
			for (const neighbour of neighbours) {
				const cos = Math.cos(angle - neighbour.angle)
				if (cos > 0) reach = Math.min(reach, neighbour.distance / (2 * cos))
			}
			areaKm2 += (Math.PI * reach ** 2) / RAYS
		}
	})

	const totalKm2 = points.length * Math.PI * radiusKm ** 2
	return {
		areaKm2,
		overlap: totalKm2 ? Math.max(0, 1 - areaKm2 / totalKm2) : 0,
	}
}

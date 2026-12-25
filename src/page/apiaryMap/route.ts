import { distanceKm, type Point } from './coverage'

export function getRouteLength(stops: Point[]) {
	let length = 0
	for (let i = 1; i < stops.length; i++) {
		length += distanceKm(stops[i - 1], stops[i])
	}
	return length
}

/**
 * Orders stops into a short route that begins with the first one. With `isRoundTrip`
 * the way back to the start is taken into account, but not added to the result.
 * Starts from the nearest-neighbour order and removes detours (2-opt), so the route
 * is good but not guaranteed to be the shortest.
 */
export function planRoute<Stop extends Point>(
	stops: Stop[],
	isRoundTrip: boolean
): Stop[] {
	if (stops.length < 3) return [...stops]

	const route = [stops[0]]
	const left = stops.slice(1)
	while (left.length) {
		const last = route[route.length - 1]
		let nearest = 0
		for (let i = 1; i < left.length; i++) {
			if (distanceKm(last, left[i]) < distanceKm(last, left[nearest])) {
				nearest = i
			}
		}
		route.push(...left.splice(nearest, 1))
	}

	let isImproved = true
	while (isImproved) {
		isImproved = false
		for (let from = 1; from < route.length - 1; from++) {
			for (let to = from + 1; to < route.length; to++) {
				// Gain of visiting stops from..to in the opposite direction
				const next = route[to + 1] ?? (isRoundTrip ? route[0] : null)
				const before =
					distanceKm(route[from - 1], route[from]) +
					(next ? distanceKm(route[to], next) : 0)
				const after =
					distanceKm(route[from - 1], route[to]) +
					(next ? distanceKm(route[from], next) : 0)
				if (after < before - 1e-6) {
					route.splice(
						from,
						to - from + 1,
						...route.slice(from, to + 1).reverse()
					)
					isImproved = true
				}
			}
		}
	}
	return route
}

/**
 * Google Maps links for the route. A link accepts a limited number of stops between
 * its ends, so a long route is split into parts, each starting where the previous
 * one ended.
 * https://developers.google.com/maps/documentation/urls/get-started#directions-action
 */
export function getDirectionsUrls(stops: Point[], maxWaypoints: number) {
	const urls: string[] = []
	const format = ({ lat, lng }: Point) => `${lat},${lng}`
	for (let start = 0; start < stops.length - 1; start += maxWaypoints + 1) {
		const part = stops.slice(start, start + maxWaypoints + 2)
		const params = new URLSearchParams({
			api: '1',
			travelmode: 'driving',
			origin: format(part[0]),
			destination: format(part[part.length - 1]),
		})
		if (part.length > 2) {
			params.set('waypoints', part.slice(1, -1).map(format).join('|'))
		}
		urls.push(`https://www.google.com/maps/dir/?${params}`)
	}
	return urls
}

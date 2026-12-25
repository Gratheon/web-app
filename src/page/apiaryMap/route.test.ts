import { describe, expect, it } from 'vitest'

import { getDirectionsUrls, getRouteLength, planRoute } from './route'

const at = (lat: number, lng: number) => ({ lat, lng })

function shortest(stops: any[], isRoundTrip: boolean) {
	const permute = (items: any[]): any[][] =>
		items.length < 2
			? [items]
			: items.flatMap((item, i) =>
					permute(items.filter((_, j) => j !== i)).map((rest) => [
						item,
						...rest,
					])
				)
	return Math.min(
		...permute(stops.slice(1)).map((rest) =>
			getRouteLength([stops[0], ...rest, ...(isRoundTrip ? [stops[0]] : [])])
		)
	)
}

describe('planRoute', () => {
	it('keeps the start and visits stops along the way', () => {
		const stops = [at(59, 25), at(59.3, 25), at(59.1, 25), at(59.2, 25)]
		expect(planRoute(stops, false).map((stop) => stop.lat)).toEqual([
			59, 59.1, 59.2, 59.3,
		])
	})

	it.each([true, false])('is close to the shortest (round trip %s)', (back) => {
		let seed = 7
		const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
		for (let run = 0; run < 20; run++) {
			const stops = Array.from({ length: 7 }, () =>
				at(58 + random(), 25 + random())
			)
			const route = planRoute(stops, back)
			expect(route[0]).toBe(stops[0])
			expect(new Set(route)).toEqual(new Set(stops))
			expect(
				getRouteLength(back ? [...route, route[0]] : route)
			).toBeLessThanOrEqual(shortest(stops, back) * 1.25)
		}
	})

	it('handles few or identical stops', () => {
		expect(planRoute([], true)).toEqual([])
		expect(planRoute([at(1, 1)], true)).toHaveLength(1)
		expect(planRoute(Array(5).fill(at(1, 1)), true)).toHaveLength(5)
	})
})

describe('getDirectionsUrls', () => {
	const stops = Array.from({ length: 8 }, (_, i) => at(i + 1, 25))
	const read = (url: string) => {
		const params = new URL(url).searchParams
		return [
			params.get('origin'),
			...(params.get('waypoints')?.split('|') ?? []),
			params.get('destination'),
		]
	}

	it('puts a short route into one link', () => {
		const urls = getDirectionsUrls(stops, 9)
		expect(urls).toHaveLength(1)
		expect(read(urls[0])).toEqual(stops.map(({ lat }) => `${lat},25`))
	})

	it('splits a long route into connected parts', () => {
		expect(getDirectionsUrls(stops, 3).map(read)).toEqual([
			['1,25', '2,25', '3,25', '4,25', '5,25'],
			['5,25', '6,25', '7,25', '8,25'],
		])
	})

	it('needs at least two stops', () => {
		expect(getDirectionsUrls(stops.slice(0, 1), 9)).toEqual([])
	})
})

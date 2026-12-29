import { afterEach, describe, expect, it, vi } from 'vitest'

import { getGradient, getImageUrl, getMonthTicks, loadScenes } from './scenes'

const scene = { id: 'S2C_scene', date: '2026-05-23', clear: 1, snow: 0 }

describe('satellite scenes', () => {
	afterEach(() => vi.unstubAllGlobals())

	it('rounds the apiary location in image links', () => {
		const url = new URL(getImageUrl(scene, 'moisture', 58.123456, 25.98765))

		expect(url.pathname).toBe('/images/S2C_scene/moisture.png')
		expect(url.searchParams.get('lat')).toBe('58.123')
		expect(url.searchParams.get('lng')).toBe('25.988')
	})

	it('places legend colors by their values', () => {
		expect(
			getGradient({
				id: 'moisture',
				stops: [
					[-0.2, '#ff0000'],
					[0, '#ffff00'],
					[0.6, '#0000ff'],
				],
			})
		).toBe('linear-gradient(to right, #ff0000 0%, #ffff00 25%, #0000ff 100%)')
	})

	it('marks the first scene of each month and skips crowded labels', () => {
		const dates = [
			...Array.from({ length: 10 }, (_, i) => `2026-06-${10 + i}`),
			'2026-07-29',
			...Array.from({ length: 10 }, (_, i) => `2026-08-${10 + i}`),
		]
		const ticks = getMonthTicks(dates.map((date) => ({ ...scene, date })))

		expect(ticks.map(({ value }) => value)).toEqual([0, 11])
		expect(getMonthTicks([scene]).map(({ value }) => value)).toEqual([0])
	})

	it('reports a failed scene list', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => ({ ok: false }))
		)

		await expect(loadScenes(58, 25)).rejects.toThrow('unavailable')
	})
})

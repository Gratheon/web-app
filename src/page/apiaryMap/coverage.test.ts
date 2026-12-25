import { describe, expect, it } from 'vitest'

import { distanceKm, getCoverage, parseLocation } from './coverage'

const KM_IN_LAT = 1 / 111.195
const base = { lat: 59, lng: 25 }
const north = (km: number) => ({ lat: base.lat + km * KM_IN_LAT, lng: 25 })

describe('parseLocation', () => {
	it('reads coordinates stored as strings', () => {
		expect(parseLocation({ lat: '59.4', lng: '-24.7' })).toEqual({
			lat: 59.4,
			lng: -24.7,
		})
		expect(parseLocation({ lat: '0', lng: '10' })).toEqual({ lat: 0, lng: 10 })
	})

	it('treats unset and invalid coordinates as missing', () => {
		expect(parseLocation({ lat: '0', lng: '0' })).toBeNull()
		expect(parseLocation({ lat: null, lng: undefined })).toBeNull()
		expect(parseLocation({ lat: '', lng: '25' })).toBeNull()
		expect(parseLocation({ lat: '95', lng: '25' })).toBeNull()
	})
})

it('measures distance', () => {
	// Tallinn - Tartu
	expect(
		distanceKm({ lat: 59.437, lng: 24.7536 }, { lat: 58.378, lng: 26.729 })
	).toBeCloseTo(163, -1)
})

describe('getCoverage', () => {
	const circle = Math.PI * 9

	it('is empty without apiaries', () => {
		expect(getCoverage([], 3)).toEqual({ areaKm2: 0, overlap: 0 })
	})

	it('adds up apiaries that are far apart', () => {
		const { areaKm2, overlap } = getCoverage([base, north(50)], 3)
		expect(areaKm2).toBeCloseTo(2 * circle, 5)
		expect(overlap).toBeCloseTo(0, 5)
	})

	it('counts the area shared by two apiaries once', () => {
		// Lens of two circles with radius r at distance r
		const lens = 9 * ((2 * Math.PI) / 3 - Math.sqrt(3) / 2)
		const { areaKm2, overlap } = getCoverage([base, north(3)], 3)
		expect(areaKm2).toBeCloseTo(2 * circle - lens, 1)
		expect(overlap).toBeCloseTo(lens / (2 * circle), 2)
	})

	it('counts apiaries at the same spot once', () => {
		const { areaKm2, overlap } = getCoverage([base, base, base], 3)
		expect(areaKm2).toBeCloseTo(circle, 5)
		expect(overlap).toBeCloseTo(2 / 3, 5)
	})
})

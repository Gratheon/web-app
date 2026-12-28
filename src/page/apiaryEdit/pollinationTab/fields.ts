import { findCrop, isBlooming, type Crop, type MonthDay } from './crops'
import { getBounds, isInRadius, type FieldGeometry } from './geometry'
import type { Region } from './regions'
import { LAST_WEEK, weekToMonthDay } from './season'

export type FieldProperties = {
	declaredName: string
	hectares: number
	crop: Crop | null
}

export type Fields = {
	type: 'FeatureCollection'
	features: {
		type: 'Feature'
		geometry: FieldGeometry
		properties: FieldProperties
	}[]
}

export type FieldMap = {
	fields: Fields
	/** Newest year of declarations, when known */
	year?: number
	attributions: string[]
}

/**
 * Loads fields whose center is within the foraging radius. Near a border
 * several countries are asked, and the ones without fields here are ignored.
 */
export async function loadFields(
	regions: Region[],
	lat: number,
	lng: number,
	signal?: AbortSignal
): Promise<FieldMap> {
	const bounds = getBounds(lat, lng)
	const results = await Promise.allSettled(
		regions.map((region) => region.load(bounds, signal))
	)

	const features: Fields['features'] = []
	const years: number[] = []
	const attributions: string[] = []
	results.forEach((result, index) => {
		if (result.status === 'rejected') return
		const { crops, attribution } = regions[index]
		let hasFields = false
		for (const { geometry, code, ...field } of result.value) {
			if (!geometry || !isInRadius(geometry, lat, lng)) continue
			hasFields = true
			if (field.year) years.push(field.year)
			features.push({
				type: 'Feature',
				geometry,
				properties: {
					declaredName: field.declaredName,
					hectares: field.hectares,
					crop: findCrop(crops, code ?? field.declaredName),
				},
			})
		}
		if (hasFields) attributions.push(attribution)
	})

	const failure = results.find((result) => result.status === 'rejected')
	if (features.length === 0 && failure) throw failure.reason

	return {
		fields: { type: 'FeatureCollection', features },
		year: years.length
			? years.reduce((newest, year) => Math.max(newest, year))
			: undefined,
		attributions,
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

export function getBloomingHectares(
	summary: CropSummary[],
	day: MonthDay
): number {
	return summary
		.filter(({ crop }) => isBlooming(crop, day))
		.reduce((total, { hectares }) => total + hectares, 0)
}

export function getPeakHectares(summary: CropSummary[]): number {
	let peak = 0
	for (let week = 0; week <= LAST_WEEK; week++) {
		peak = Math.max(peak, getBloomingHectares(summary, weekToMonthDay(week)))
	}
	return peak
}

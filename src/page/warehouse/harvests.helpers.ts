export type HoneyHarvest = {
	id: string
	hiveId: string
	hiveNumber?: number | null
	apiaryId?: string | null
	apiaryName?: string | null
	harvestedOn: string
	frameCount: number
	honeyKg?: number | null
}

export type HarvestTotals = {
	honeyKg: number
	frameCount: number
	/** Harvests without weight, they are missing from honeyKg */
	notWeighed: number
}

export const getHarvestYear = (harvest: HoneyHarvest) =>
	harvest.harvestedOn.slice(0, 4)

/** Years that have harvests, newest first. */
export function getHarvestYears(harvests: HoneyHarvest[]): string[] {
	return [...new Set(harvests.map(getHarvestYear))].sort().reverse()
}

export function getHarvestTotals(harvests: HoneyHarvest[]): HarvestTotals {
	const totals = { honeyKg: 0, frameCount: 0, notWeighed: 0 }
	for (const harvest of harvests) {
		totals.honeyKg += harvest.honeyKg ?? 0
		totals.frameCount += harvest.frameCount
		if (harvest.honeyKg == null) totals.notWeighed++
	}
	totals.honeyKg = Math.round(totals.honeyKg * 100) / 100
	return totals
}

/** Yield of every hive, the most productive first. */
export function getHarvestsByHive(harvests: HoneyHarvest[]) {
	const byHive = new Map<string, HoneyHarvest[]>()
	for (const harvest of harvests) {
		byHive.set(harvest.hiveId, [...(byHive.get(harvest.hiveId) || []), harvest])
	}
	return [...byHive.values()]
		.map((items) => ({ hive: items[0], ...getHarvestTotals(items) }))
		.sort((a, b) => b.honeyKg - a.honeyKg || b.frameCount - a.frameCount)
}

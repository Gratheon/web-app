export interface EntranceMovement {
	time: string
	beesIn?: number | null
	beesOut?: number | null
}

export interface DailyBeeLoss {
	/** Local noon of the day, in seconds */
	time: number
	beesIn: number
	beesOut: number
	loss: number
}

/**
 * Bees that left the hive and did not return, per local calendar day, summed over all entrances.
 * Days without readings are omitted. A day when more bees returned than left has no loss.
 *
 * Only days that fit into timeFrom..timeTo entirely are returned: foragers are still
 * outside during the day, so an unfinished day would always look like a loss.
 */
export function calculateDailyBeeLoss(
	metrics: EntranceMovement[] | null | undefined,
	timeFrom: Date,
	timeTo: Date
): DailyBeeLoss[] {
	const days = new Map<number, { beesIn: number; beesOut: number }>()

	for (const { time, beesIn, beesOut } of metrics || []) {
		// WHY: a reading of only one direction would distort the balance
		if (beesIn == null || beesOut == null) continue

		const date = new Date(time)
		const year = date.getFullYear()
		const month = date.getMonth()
		const day = date.getDate()
		if (new Date(year, month, day) < timeFrom) continue
		if (new Date(year, month, day + 1) > timeTo) continue

		// WHY: charts show dates in UTC, where local midnight can belong to the previous day
		const noon = new Date(year, month, day, 12).getTime() / 1000
		const total = days.get(noon) || { beesIn: 0, beesOut: 0 }
		total.beesIn += beesIn
		total.beesOut += beesOut
		days.set(noon, total)
	}

	return Array.from(days, ([time, { beesIn, beesOut }]) => ({
		time,
		beesIn: Math.round(beesIn),
		beesOut: Math.round(beesOut),
		loss: Math.max(0, Math.round(beesOut - beesIn)),
	})).sort((a, b) => a.time - b.time)
}

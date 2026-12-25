// WHY: heatmap days are UTC days on the server (gate-video-stream), so the
// arithmetic stays in UTC. Mixing local parsing with toISOString() skipped or
// repeated days east of UTC.
export function shiftDate(date: string, days: number) {
	const parsed = new Date(`${date}T00:00:00Z`)
	if (Number.isNaN(parsed.getTime())) return date
	parsed.setUTCDate(parsed.getUTCDate() + days)
	return parsed.toISOString().slice(0, 10)
}

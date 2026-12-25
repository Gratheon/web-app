// Same limit as in swarm-api
const MAX_HONEY_KG = 1000

/** Weight typed by the user: null when empty, undefined when it is not valid. */
export function parseHoneyKg(value: string): number | null | undefined {
	const text = value.trim().replace(',', '.')
	if (!text) return null
	if (!/^\d+(\.\d+)?$/.test(text)) return undefined
	const kg = Math.round(Number(text) * 100) / 100
	return kg <= MAX_HONEY_KG ? kg : undefined
}

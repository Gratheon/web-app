/** Telemetry is requested per hive, and more columns are not readable anyway. */
export const MAX_HIVES = 20
const DEFAULT_HIVES = 5
const STORAGE_KEY = 'compare.hiveIds'

/** `saved` is a comma-separated list. An empty one means that everything was deselected. */
export function resolveSelection(
	saved: string | null,
	apiaries: Array<{ hives: Array<{ id: string | number }> }>
): string[] {
	const known = apiaries.flatMap(({ hives }) => hives.map(({ id }) => `${id}`))
	if (saved === '') return []

	const ids = [...new Set((saved || '').split(','))]
		.filter((id) => known.includes(id))
		.slice(0, MAX_HIVES)
	if (ids.length > 0) return ids

	const apiary = apiaries.find(({ hives }) => hives.length > 1)
	return (apiary ? apiary.hives.map(({ id }) => `${id}`) : known).slice(
		0,
		DEFAULT_HIVES
	)
}

export function loadSelection(): string | null {
	try {
		return localStorage.getItem(STORAGE_KEY)
	} catch {
		return null
	}
}

export function saveSelection(ids: string[]) {
	try {
		localStorage.setItem(STORAGE_KEY, ids.join(','))
	} catch {
		// The selection also lives in the URL, remembering it is optional
	}
}

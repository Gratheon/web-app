import type { CalendarItem } from './types'

export const QUEEN_STAGES = [
	{ value: 'CUP', label: 'Egg in queen cup' },
	{ value: 'VIRGIN', label: 'Virgin queen emerged' },
	{ value: 'MATING', label: 'Mating flight' },
	{ value: 'LAYING', label: 'Started laying eggs' },
	{ value: 'INFERTILE', label: 'Infertile queen' },
	{ value: 'DEAD', label: 'Queen died' },
]

export type Queen = {
	id: string
	name?: string | null
	hiveNumber?: number | null
}

export function queenStageLabel(item: CalendarItem) {
	return QUEEN_STAGES.find((stage) => stage.value === item.templateKey)?.label
}

export function queenName(item: CalendarItem): string {
	try {
		const args =
			typeof item.label.args === 'string'
				? JSON.parse(item.label.args)
				: item.label.args
		return args?.queenName || ''
	} catch {
		return ''
	}
}

export function listQueens(
	data: any,
	apiaryId: string | null,
	hiveId: string | null
): Queen[] {
	const inHives = (data?.apiaries || [])
		.filter((apiary: any) => !apiaryId || apiary.id === apiaryId)
		.flatMap((apiary: any) => apiary.hives || [])
		.filter((hive: any) => !hiveId || hive.id === hiveId)
		.flatMap((hive: any) =>
			(hive.families || []).map((family: any) => ({
				id: String(family.id),
				name: family.name,
				hiveNumber: hive.hiveNumber,
			}))
		)
	const warehouseQueens = apiaryId || hiveId ? [] : data?.warehouseQueens || []
	const stored = warehouseQueens.map((family: any) => ({
		id: String(family.id),
		name: family.name,
	}))
	return [
		...new Map<string, Queen>(
			[...stored, ...inHives].map((queen) => [queen.id, queen])
		).values(),
	]
}

export function localDay(date = new Date()) {
	const month = String(date.getMonth() + 1).padStart(2, '0')
	return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`
}

export function yearAgoDay() {
	const date = new Date()
	date.setFullYear(date.getFullYear() - 1)
	date.setDate(date.getDate() + 1)
	return localDay(date)
}

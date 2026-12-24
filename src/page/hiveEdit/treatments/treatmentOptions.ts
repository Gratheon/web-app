import type { AutocompleteOption } from '@/shared/autocomplete'

type PastTreatment = { type?: string | null; added?: string | null }

export const FLUVALINATE_BRANDS = [
	'APIXPERT',
	'APIFLUME',
	'APIFLUVA',
	'MAVRILK',
]

// Treatments of all hives, as returned by the TreatmentTypeInput query
export function collectPastTreatments(data: any): PastTreatment[] {
	return (data?.apiaries || [])
		.flatMap((apiary) => apiary?.hives || [])
		.flatMap((hive) => hive?.families || [])
		.flatMap((family) => family?.treatments || [])
		.filter(Boolean)
}

// Types the user already used go first (latest on top), then built-in ones
export function buildTreatmentOptions(
	pastTreatments: PastTreatment[],
	builtInOptions: AutocompleteOption[]
): AutocompleteOption[] {
	const time = (treatment: PastTreatment) =>
		new Date(treatment.added || 0).getTime() || 0
	const hints = new Map(
		builtInOptions.map(({ value, hint }) => [value.toLowerCase(), hint])
	)
	const options = new Map<string, AutocompleteOption>()

	for (const { type } of [...pastTreatments].sort(
		(a, b) => time(b) - time(a)
	)) {
		const value = type?.trim()
		const key = value?.toLowerCase()
		if (value && key && !options.has(key)) {
			options.set(key, { value, hint: hints.get(key) })
		}
	}
	for (const option of builtInOptions) {
		const key = option.value.toLowerCase()
		if (!options.has(key)) {
			options.set(key, option)
		}
	}

	return [...options.values()]
}

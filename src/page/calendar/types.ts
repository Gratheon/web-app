export type CalendarItem = {
	id: string
	kind: 'HISTORICAL_RECORD' | 'GENERATED_REMINDER' | 'USER_EVENT'
	sourceType: string
	date: string
	templateKey?: string | null
	label: {
		translationKey: string
		fallback: string
		args?: string | Record<string, string>
	}
	details?: { fallback: string }
	hive?: { id: string; hiveNumber?: number }
	apiary?: { id: string; name?: string }
	source: {
		sourceType: string
		sourceId?: string
		hiveId?: string
		apiaryId?: string
		familyId?: string
	}
}

// A group inspection stays open after the upload, so that more photos can be
// added, and is completed for all its hives later as a second step. Photo
// analysis does not have to finish first: image-splitter saves late results to
// the completed inspection.

const STORAGE_KEY = 'inspections.open'

export type OpenInspectionHive = {
	apiaryId: number
	hiveId: number
	hiveNumber?: number
}

export type OpenInspection = {
	date: string
	hives: OpenInspectionHive[]
}

export function getOpenInspection(): OpenInspection | null {
	try {
		const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
		return value?.date && value.hives?.length ? value : null
	} catch {
		return null
	}
}

function save(inspection: OpenInspection) {
	if (inspection.hives.length === 0) {
		localStorage.removeItem(STORAGE_KEY)
	} else {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(inspection))
	}
}

export function addHiveToOpenInspection(
	hive: OpenInspectionHive,
	date: string
) {
	const current = getOpenInspection()
	const hives = current?.hives || []

	save({
		date,
		hives: hives.some((item) => item.hiveId === hive.hiveId)
			? hives
			: [...hives, hive],
	})
}

/** Does nothing until the first photo opens the inspection. */
export function setOpenInspectionDate(date: string) {
	const current = getOpenInspection()
	if (current) save({ ...current, date })
}

export function removeHiveFromOpenInspection(hiveId: number) {
	const current = getOpenInspection()
	if (!current) return
	save({
		...current,
		hives: current.hives.filter((hive) => hive.hiveId !== hiveId),
	})
}

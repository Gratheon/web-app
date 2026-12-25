import { gql, useQuery } from 'urql'

import { HiveInspectionCellStats } from '@/models/frameSideCells'

// The alias hides these cells from the offline cache, which would save them as
// the current state of the frame sides.
const ARCHIVED_CELLS_QUERY = gql`
	query inspectionArchivedCells($inspectionId: ID!) {
		archivedFrameSides: frameSidesInspections(inspectionId: $inspectionId) {
			frameSideId
			inspectionId
			cells {
				id
				broodPercent
				droneBroodPercent
				cappedBroodPercent
				eggsPercent
				nectarPercent
				pollenPercent
				honeyPercent
			}
		}
	}
`

const STAT_KEYS = [
	'broodPercent',
	'droneBroodPercent',
	'cappedBroodPercent',
	'eggsPercent',
	'nectarPercent',
	'pollenPercent',
	'honeyPercent',
] as const

/** Average of the analysed frame sides, or null when none is analysed yet. */
export function averageCellStats(
	frameSides: { cells?: HiveInspectionCellStats | null }[]
): HiveInspectionCellStats | null {
	const analysed = frameSides
		.map(({ cells }) => cells)
		.filter((cells) => cells && STAT_KEYS.some((key) => cells[key] != null))
	if (analysed.length === 0) return null

	return Object.fromEntries(
		STAT_KEYS.map((key) => [
			key,
			analysed.reduce((sum, cells) => sum + (cells![key] || 0), 0) /
				analysed.length,
		])
	)
}

/** Loads statistics of an inspection that was completed before its photo analysis. */
export function useLateCellStats(inspectionId: number, isPending: boolean) {
	const [{ data }] = useQuery({
		query: ARCHIVED_CELLS_QUERY,
		variables: { inspectionId },
		pause: !isPending,
		requestPolicy: 'cache-and-network',
	})
	return averageCellStats(data?.archivedFrameSides || [])
}

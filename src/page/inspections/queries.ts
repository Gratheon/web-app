import { apiClient, gql } from '@/api'

export const APIARIES_QUERY = gql`
	query inspectionApiaries {
		apiaries {
			id
			name
			hives {
				id
				hiveNumber
				hiveType
				status
				family {
					id
					name
				}
				families {
					id
					name
					added
				}
				boxes {
					id
					position
					type
					color
					holeCount
					roofStyle
				}
			}
		}
	}
`

// Fills the offline cache, so that any hive can be inspected without a connection
export const HIVE_FRAMES_QUERY = gql`
	query inspectionHiveFrames {
		apiaries {
			id
			hives {
				id
				boxes {
					id
					position
					type
					frames {
						id
						position
						type
						leftSide {
							id
						}
						rightSide {
							id
						}
					}
				}
			}
		}
	}
`

// `hive` of an item is deliberately not requested: the offline cache would
// treat the calendar item as its apiary. Hives are resolved via source.hiveId.
export const INSPECTION_HISTORY_QUERY = gql`
	query inspectionHistory($input: CalendarInput!) {
		calendar(input: $input) {
			items {
				id
				date
				source {
					sourceId
					hiveId
					apiaryId
				}
			}
		}
	}
`

export const HIVE_STATE_QUERY = gql`
	query inspectionHiveState($id: ID!) {
		hive(id: $id) {
			id
			hiveNumber
			status
			inspectionCount
			family {
				id
				name
				race
				added
				color
			}
			boxes {
				id
				position
				type
				color
				holeCount
				roofStyle
				frames {
					id
					position
					type
					leftSide {
						id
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
					rightSide {
						id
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
			}
			files {
				frameSideId
				isCellsDetectionComplete
				file {
					id
					url
				}
			}
		}
	}
`

/** Loads the hive from the server and, as a side effect, refreshes the local cache. */
export async function fetchHiveState(hiveId: number) {
	const result = await apiClient
		.query(HIVE_STATE_QUERY, { id: hiveId }, { requestPolicy: 'network-only' })
		.toPromise()
	// Offline, the exchange clears `error` and answers from the cache
	const error = result.error || (result as any).originalError
	if (error) throw error
	if (!result.data?.hive) throw new Error('Hive was not found.')
	return result.data.hive
}

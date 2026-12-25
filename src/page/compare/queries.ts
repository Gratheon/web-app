import { gql } from '@/api'

export const COMPARE_HIVES_QUERY = gql`
	query compareHives {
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
					race
					added
					treatments {
						id
						hiveId
						added
					}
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

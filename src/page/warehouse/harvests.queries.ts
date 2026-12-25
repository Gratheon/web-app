import { gql } from '@/api'

export const HONEY_HARVESTS_QUERY = gql`
	query honeyHarvests {
		honeyHarvests {
			id
			hiveId
			hiveNumber
			apiaryId
			apiaryName
			harvestedOn
			frameCount
			honeyKg
		}
	}
`

export const SET_HARVEST_WEIGHT_MUTATION = gql`
	mutation setHoneyHarvestWeight($id: ID!, $honeyKg: Float) {
		setHoneyHarvestWeight(id: $id, honeyKg: $honeyKg) {
			id
			honeyKg
		}
	}
`

export const DELETE_HARVEST_MUTATION = gql`
	mutation deleteHoneyHarvest($id: ID!) {
		deleteHoneyHarvest(id: $id)
	}
`

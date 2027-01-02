import { gql } from '@/api'

export const SET_QUEEN_STAGE = gql`
	mutation setQueenStage($familyId: ID!, $stage: QueenStage!, $date: String!) {
		setQueenStage(familyId: $familyId, stage: $stage, date: $date) {
			id
		}
	}
`

export const DELETE_QUEEN_STAGE = gql`
	mutation deleteQueenStage($id: ID!) {
		deleteQueenStage(id: $id)
	}
`

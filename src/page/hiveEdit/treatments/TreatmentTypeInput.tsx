import { useMemo } from 'react'

import { gql, useQuery } from '@/api'
import Autocomplete from '@/shared/autocomplete'
import { useTranslation } from '@/shared/translate'

import {
	buildTreatmentOptions,
	collectPastTreatments,
	FLUVALINATE_BRANDS,
} from './treatmentOptions'
import styles from './styles.module.less'

const PAST_TREATMENTS_QUERY = gql`
	query pastTreatmentTypes {
		apiaries {
			__typename
			id
			hives {
				__typename
				id
				families {
					__typename
					id
					treatments {
						__typename
						id
						type
						added
					}
				}
			}
		}
	}
`

export default function TreatmentTypeInput({
	value,
	onChange,
	recentTypes = [],
}: {
	value: string
	onChange: (value: string) => void
	// types added since the page was opened, not yet in the query result
	recentTypes?: string[]
}) {
	// Suggestions are optional: on failure the built-in ones are still offered
	const { data } = useQuery(PAST_TREATMENTS_QUERY)
	const label = useTranslation('Treatment type')
	const fluvalinateHint = useTranslation('Fluvalinate strips')

	const options = useMemo(() => {
		const now = new Date().toISOString()
		return buildTreatmentOptions(
			[
				...recentTypes.map((type) => ({ type, added: now })),
				...collectPastTreatments(data),
			],
			FLUVALINATE_BRANDS.map((brand) => ({
				value: brand,
				hint: fluvalinateHint,
			}))
		)
	}, [data, recentTypes, fluvalinateHint])

	return (
		<Autocomplete
			className={styles.typeInput}
			value={value}
			onChange={onChange}
			options={options}
			ariaLabel={label}
			placeholder="Apivar, Oxalic acid ..."
		/>
	)
}

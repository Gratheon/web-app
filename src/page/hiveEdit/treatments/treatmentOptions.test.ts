import { describe, expect, it } from 'vitest'

import {
	buildTreatmentOptions,
	collectPastTreatments,
} from './treatmentOptions'

const builtIn = [{ value: 'APIXPERT', hint: 'Fluvalinate strips' }]

describe('treatment options', () => {
	it('puts past types first, latest on top, without duplicates', () => {
		const options = buildTreatmentOptions(
			[
				{ type: 'Oxalic acid', added: '2024-01-01T00:00:00Z' },
				{ type: ' Apivar ', added: '2025-01-01T00:00:00Z' },
				{ type: 'oxalic ACID', added: '2023-01-01T00:00:00Z' },
				{ type: '', added: '2025-02-01T00:00:00Z' },
			],
			builtIn
		)

		expect(options.map((o) => o.value)).toEqual([
			'Apivar',
			'Oxalic acid',
			'APIXPERT',
		])
	})

	it('keeps the built-in hint for a brand used before', () => {
		expect(
			buildTreatmentOptions([{ type: 'Apixpert', added: null }], builtIn)
		).toEqual([{ value: 'Apixpert', hint: 'Fluvalinate strips' }])
	})

	it('collects treatments from all hives and tolerates missing data', () => {
		expect(collectPastTreatments(undefined)).toEqual([])
		expect(
			collectPastTreatments({
				apiaries: [
					{ hives: null },
					{
						hives: [
							{ families: [{ treatments: [{ type: 'A' }] }] },
							{ families: [{ treatments: null }, null] },
							{ families: [{ treatments: [{ type: 'B' }] }] },
						],
					},
				],
			}).map((t) => t.type)
		).toEqual(['A', 'B'])
	})
})

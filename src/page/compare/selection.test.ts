import { describe, expect, it } from 'vitest'

import { MAX_HIVES, resolveSelection } from './selection'

const hives = (...ids: number[]) => ({ hives: ids.map((id) => ({ id })) })

describe('resolveSelection', () => {
	it('keeps known hives of any apiary in the saved order', () => {
		expect(resolveSelection('5,1,99,1', [hives(1, 2), hives(5)])).toEqual([
			'5',
			'1',
		])
	})

	it('starts with the first apiary that has something to compare', () => {
		const apiaries = [hives(1), hives(2, 3, 4, 5, 6, 7)]
		expect(resolveSelection(null, apiaries)).toEqual(['2', '3', '4', '5', '6'])
		expect(resolveSelection('99', apiaries)).toHaveLength(5)
	})

	it('does not reselect hives after everything was deselected', () => {
		expect(resolveSelection('', [hives(1, 2)])).toEqual([])
	})

	it('limits the number of hives', () => {
		const ids = Array.from({ length: 30 }, (_, index) => index + 1)
		expect(resolveSelection(ids.join(','), [hives(...ids)])).toHaveLength(
			MAX_HIVES
		)
	})
})

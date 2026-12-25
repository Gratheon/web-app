import { describe, expect, it } from 'vitest'

import { groupByDay } from './history'
import {
	buildSections,
	listSlots,
	placePhotos,
	sortFilesByCaptureTime,
} from './slots'

const frame = (id: number, position: number, type = 'FOUNDATION') => ({
	id: String(id),
	position,
	type,
	leftSide: { id: String(id * 10 + 1) },
	rightSide: { id: String(id * 10 + 2) },
})

const hive = {
	boxes: [
		{ id: '1', position: 1, frames: [frame(2, 2), frame(1, 1)] },
		{
			id: '2',
			position: 3,
			frames: [frame(3, 1), frame(4, 2, 'FEEDER')],
		},
		{ id: '3', position: 0, frames: null },
	],
	files: [{ frameSideId: '12' }],
}

describe('inspection slots', () => {
	it('lists frame sides from the top section down, without feeders', () => {
		const sections = buildSections(hive)

		expect(sections.map((section) => section.number)).toEqual([2, 1])
		expect(listSlots(sections)).toEqual([
			{ frameSideId: 31, side: 'left', hasPhoto: false },
			{ frameSideId: 32, side: 'right', hasPhoto: false },
			{ frameSideId: 11, side: 'left', hasPhoto: false },
			{ frameSideId: 12, side: 'right', hasPhoto: true },
			{ frameSideId: 21, side: 'left', hasPhoto: false },
			{ frameSideId: 22, side: 'right', hasPhoto: false },
		])
	})

	it('skips sides with photos and leaves photos that do not fit', () => {
		const slots = listSlots(buildSections(hive))
		const placed = placePhotos(
			{ 21: { hiveId: 7, photoId: 'x' } },
			['a', 'b', 'c'],
			7,
			slots,
			11
		)

		expect(placed).toEqual({
			21: { hiveId: 7, photoId: 'x' },
			11: { hiveId: 7, photoId: 'a' },
			22: { hiveId: 7, photoId: 'b' },
		})
	})

	it('sorts photos by time, then by number in the name', () => {
		const file = (name: string, lastModified: number) =>
			new File([''], name, { lastModified })

		expect(
			sortFilesByCaptureTime([
				file('img10', 5),
				file('img9', 5),
				file('z', 1),
			]).map((item) => item.name)
		).toEqual(['z', 'img9', 'img10'])
	})

	it('groups inspections of one local day, newest first', () => {
		const item = (id: string, date: Date) => ({
			id,
			date: date.toISOString(),
			source: {},
		})
		const days = groupByDay([
			item('a', new Date(2026, 5, 1, 0, 30)),
			item('b', new Date(2026, 5, 2, 12)),
			item('c', new Date(2026, 5, 1, 23, 30)),
		])

		expect(days.map((day) => [day.day, day.items.map((i) => i.id)])).toEqual([
			['2026-06-02', ['b']],
			['2026-06-01', ['a', 'c']],
		])
	})
})

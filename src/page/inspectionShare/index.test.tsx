import { render } from 'preact'
import { act } from 'preact/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const box = {
	id: '1',
	type: 'DEEP',
	position: 0,
	color: '#ff0000',
	holeCount: 8,
	roofStyle: 'FLAT',
}

vi.mock('urql', () => ({
	gql: (parts: TemplateStringsArray) => parts.join(''),
	// Like the server, returns only the requested fields
	useQuery: ({ query }: { query: string }) => {
		const fields = query.slice(
			query.indexOf('boxes {'),
			query.indexOf('family')
		)
		const requested = Object.entries(box).filter(([name]) =>
			new RegExp(`\\b${name}\\b`).test(fields)
		)
		return [
			{
				data: {
					inspection: { id: '7', data: '{}' },
					hive: { id: '5', boxes: [Object.fromEntries(requested)] },
				},
			},
		]
	},
}))
vi.mock('react-router-dom', () => ({
	useParams: () => ({ apiaryId: '3', hiveId: '5', inspectionId: '7' }),
}))
vi.mock('react-color/es/Github', () => ({ default: () => null }))
vi.mock('../inspectionList/inspectionView', () => ({ default: () => null }))
vi.mock('@/page/inspectionList/inspectionBar', () => ({ default: () => null }))
vi.mock('@/page/hiveEdit/hiveTopInfo/queenColor', () => ({
	default: () => null,
}))
vi.mock('@/shared/dateTimeFormat', () => ({ default: () => null }))
vi.mock('@/shared/messageError', () => ({ default: () => null }))
vi.mock('@/shared/messageNotFound', () => ({ default: () => null }))

import hiveStyles from '@/shared/hive/index.module.less'
import InspectionShare from './index'

describe('InspectionShare', () => {
	const root = document.createElement('div')

	beforeEach(() => {
		vi.spyOn(console, 'log').mockReturnValue()
	})
	afterEach(() => {
		render(null, root)
		vi.restoreAllMocks()
	})

	it('shows hive sections in their own colors', async () => {
		await act(() => render(<InspectionShare />, root))

		const section = root.querySelector<HTMLElement>(`.${hiveStyles.box}`)
		expect(section.style.backgroundColor).toBe('rgb(255, 0, 0)')
		// Drawn only when the section type is known
		expect(root.querySelector(`.${hiveStyles.gripNotch}`)).not.toBeNull()
	})
})

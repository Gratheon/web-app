import { render as renderPreact } from 'preact'
import { act } from 'preact/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const user = vi.hoisted(() => ({ temperatureUnit: 'celsius', locale: 'en-US' }))
vi.mock('dexie-react-hooks', () => ({ useLiveQuery: () => user }))
vi.mock('react-router-dom', () => ({
	useNavigate: () => vi.fn(),
	Link: ({ to, children }: any) => <a href={to}>{children}</a>,
}))
vi.mock('@/models/user', () => ({ getUser: vi.fn() }))
vi.mock('@/shared/translate', () => ({
	default: ({ children }: any) => children,
	useTranslation: (key: string) => key,
}))
vi.mock('./HivePicture', () => ({ default: () => null }))

import { COMPARISON_METRICS } from './comparison'
import ComparisonTable from './ComparisonTable'

const row = (hiveId: string, values: Record<string, number>) => ({
	hiveId,
	apiaryId: '7',
	hiveNumber: Number(hiveId),
	values: {
		...Object.fromEntries(COMPARISON_METRICS.map(({ key }) => [key, null])),
		...values,
	} as any,
})

describe('ComparisonTable', () => {
	let container: HTMLDivElement
	const onReferenceChange = vi.fn()
	const onRemove = vi.fn()
	const show = (rows: any[], props = {}) =>
		act(() =>
			renderPreact(
				<ComparisonTable
					rows={rows}
					hives={rows.map(({ hiveId }) => ({ id: hiveId }))}
					loadingIds={[]}
					referenceId={null}
					onReferenceChange={onReferenceChange}
					onRemove={onRemove}
					{...props}
				/>,
				container
			)
		)
	const names = () =>
		[...container.querySelectorAll('thead a')].map((a) => a.textContent)
	const cells = () =>
		[...container.querySelectorAll('tbody td')].map((td) => td.textContent)

	beforeEach(() => {
		container = document.createElement('div')
	})
	afterEach(() => {
		renderPreact(null, container)
		user.temperatureUnit = 'celsius'
		vi.clearAllMocks()
	})

	it('shows hives as columns next to their average', () => {
		show([row('1', { weight: 30 }), row('2', { weight: 50 }), row('3', {})])
		expect(names()).toEqual(['Hive #1', 'Hive #2', 'Hive #3'])
		expect(cells()).toEqual(['40.0±14.1', '30.0-25%', '50.0+25%', '—'])
		expect(container.textContent).toContain('No data for the selected hives:')
	})

	it('compares with a chosen hive, which goes first', () => {
		show(
			[
				row('1', { mitesPer100: 1, weight: 30 }),
				row('2', { mitesPer100: 4, weight: 60 }),
			],
			{ referenceId: '2' }
		)
		expect(names()).toEqual(['Hive #2', 'Hive #1'])
		expect(cells()).toEqual(['60.0', '30.0-50%', '4.0', '1.0-3.0'])
	})

	it('falls back to the average when the chosen hive is not compared', () => {
		show([row('1', { weight: 30 }), row('2', { weight: 50 })], {
			referenceId: '99',
		})
		expect(cells()[0]).toBe('40.0±14.1')
	})

	it('reorders hives by a clicked metric', () => {
		show([
			row('1', { weight: 30 }),
			row('2', { weight: 50 }),
			row('3', { weight: 40 }),
		])
		const click = () =>
			act(() =>
				container.querySelector<HTMLButtonElement>('tbody button')!.click()
			)
		click()
		expect(names()).toEqual(['Hive #2', 'Hive #3', 'Hive #1'])
		click()
		expect(names()).toEqual(['Hive #1', 'Hive #3', 'Hive #2'])
	})

	it('converts temperatures, but not their differences, with an offset', () => {
		user.temperatureUnit = 'fahrenheit'
		show([row('1', { temperature: 30 }), row('2', { temperature: 40 })])
		expect(cells()).toEqual(['95.0±12.7', '86.0-9.0', '104.0+9.0'])
	})

	it('removes a hive and shows which ones are loading', () => {
		show([row('1', { weight: 30 }), row('2', {})], { loadingIds: ['2'] })
		expect(cells()[2]).toBe('…')
		container.querySelector<HTMLButtonElement>('thead button')!.click()
		expect(onRemove).toHaveBeenCalledWith('1')
	})
})

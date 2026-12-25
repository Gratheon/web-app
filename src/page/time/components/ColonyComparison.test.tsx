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

import { COMPARISON_METRICS } from '../comparison'
import ColonyComparison from './ColonyComparison'

const row = (hiveId: string, values: Record<string, number>) => ({
	hiveId,
	apiaryId: '7',
	hiveNumber: Number(hiveId),
	queenName: `Queen ${hiveId}`,
	values: {
		...Object.fromEntries(COMPARISON_METRICS.map(({ key }) => [key, null])),
		...values,
	} as any,
})
let container: HTMLDivElement
const show = (rows: any[]) => {
	act(() => renderPreact(<ColonyComparison rows={rows} />, container))
	return container
}
const names = (container: Element) =>
	[...container.querySelectorAll('tbody a')].map((a) => a.textContent)

describe('ColonyComparison', () => {
	beforeEach(() => {
		container = document.createElement('div')
	})
	afterEach(() => {
		renderPreact(null, container)
		user.temperatureUnit = 'celsius'
	})

	it('asks for a second hive', () => {
		const container = show([row('1', { weight: 30 })])
		expect(container.querySelector('table')).toBeNull()
		expect(container.textContent).toContain('Select at least two hives')
	})

	it('shows only metrics with data and links hives', () => {
		const container = show([row('1', { weight: 30 }), row('2', {})])
		expect(container.querySelectorAll('thead th')).toHaveLength(2)
		expect(container.querySelector('tbody a')!.getAttribute('href')).toBe(
			'/apiaries/7/hives/1'
		)
		expect(container.querySelectorAll('tbody td')[1].textContent).toBe('—')
	})

	it('sorts by a clicked metric', () => {
		const container = show([
			row('1', { weight: 30 }),
			row('2', { weight: 50 }),
			row('3', { weight: 40 }),
		])
		const click = () =>
			act(() =>
				container.querySelector<HTMLButtonElement>('thead button')!.click()
			)
		click()
		expect(names(container)).toEqual(['Hive #2', 'Hive #3', 'Hive #1'])
		click()
		expect(names(container)).toEqual(['Hive #1', 'Hive #3', 'Hive #2'])
	})

	it('converts temperatures, but not their deviation, with an offset', () => {
		user.temperatureUnit = 'fahrenheit'
		const container = show([
			row('1', { temperature: 30 }),
			row('2', { temperature: 40 }),
		])
		const cells = [...container.querySelectorAll('td')].map(
			(td) => td.textContent
		)
		expect(cells).toEqual(['86.0', '104.0', '95.0', '86.0 … 104.0', '12.7'])
	})
})

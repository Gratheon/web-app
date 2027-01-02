import { render as renderPreact } from 'preact'
import { act } from 'react-dom/test-utils'
import { formatDateTimeByLocale } from '@/shared/dateLocale'
import styles from './styles.module.less'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CalendarPage from './index'

const calendarResponse = {
	range: {
		from: '2026-06-01T00:00:00.000Z',
		to: '2026-06-30T23:59:59.000Z',
		capped: false,
	},
	items: [
		{
			id: '1',
			kind: 'HISTORICAL_RECORD',
			sourceType: 'INSPECTION',
			date: '2026-06-15T12:00:00.000Z',
			label: { fallback: 'Inspection' },
			source: { apiaryId: 'a1', hiveId: 'h1', sourceId: 'i1' },
		},
	],
	inspectionRecency: [
		{
			hive: { id: 'h1', hiveNumber: 1 },
			latestAt: '2026-06-15T12:00:00.000Z',
			isInsideSelectedRange: true,
		},
	],
}

const mockUseQuery = vi.fn((_query?: any, _options?: any) => ({
	data: { calendar: calendarResponse },
	loading: false,
	error: null,
}))

const mockReexecute = vi.fn()
const mockAddEvent = vi.fn()
const mockDeleteEvent = vi.fn()
const mockSetStage = vi.fn()
const mockDeleteStage = vi.fn()

vi.mock('react-router-dom', () => ({
	NavLink: ({
		children,
		className,
		to,
	}: {
		children: any
		className?: string
		to: string
	}) => (
		<a className={className} href={to}>
			{children}
		</a>
	),
	useNavigate: () => vi.fn(),
}))

vi.mock('urql', () => ({
	useMutation: (query: any) => [
		{ fetching: false },
		query.includes('addCalendarEvent')
			? mockAddEvent
			: query.includes('setQueenStage')
				? mockSetStage
				: query.includes('deleteQueenStage')
					? mockDeleteStage
					: mockDeleteEvent,
	],
}))

vi.mock('@/api', () => ({
	gql: (strs: any) => strs[0],
	useQuery: (query: any, options?: any) => mockUseQuery(query, options),
}))

describe('CalendarPage', () => {
	let container: HTMLDivElement

	beforeEach(() => {
		vi.useFakeTimers()
		vi.setSystemTime(new Date('2026-06-21T21:30:00.000Z'))
		mockUseQuery.mockReturnValue({
			data: { calendar: calendarResponse },
			loading: false,
			error: null,
		})
		container = document.createElement('div')
		document.body.appendChild(container)
	})

	afterEach(() => {
		renderPreact(null, container)
		container.remove()
		vi.useRealTimers()
	})

	it('renders calendar header', () => {
		renderPreact(<CalendarPage />, container)
		expect(container.innerHTML).toContain('Calendar')
		expect(container.innerHTML).toContain('Historical hive activity')
	})

	it('places month navigation alongside the filters', () => {
		renderPreact(<CalendarPage />, container)

		const filters = container.querySelector(`.${styles.filters}`)
		const controls = container.querySelector(`.${styles.controls}`)

		expect(filters?.contains(controls)).toBe(true)
	})

	it('enables inspections, treatments, and queens by default', () => {
		renderPreact(<CalendarPage />, container)

		const checkboxes = Array.from(
			container.querySelectorAll<HTMLInputElement>(
				`.${styles.checkboxGroup} input[type="checkbox"]`
			)
		)
		expect(checkboxes.map((checkbox) => checkbox.checked)).toEqual([
			true,
			false,
			true,
			true,
			true,
		])

		const calendarOptions = mockUseQuery.mock.calls.find(
			([query]) => typeof query === 'string' && query.includes('query calendar')
		)?.[1]
		expect(calendarOptions?.variables?.input?.sourceTypes).toEqual([
			'INSPECTION',
			'TREATMENT_REMINDER',
			'QUEEN_MILESTONE',
			'CUSTOM_EVENT',
		])
	})

	it('renders accessible arrow buttons for month navigation', () => {
		renderPreact(<CalendarPage />, container)

		const previousButton = container.querySelector(
			'button[aria-label="Previous Month"]'
		)
		const nextButton = container.querySelector(
			'button[aria-label="Next Month"]'
		)

		expect(previousButton?.querySelector('svg')).not.toBeNull()
		expect(nextButton?.querySelector('svg')).not.toBeNull()
	})

	it('shows no calendar items when all source filters are unchecked', () => {
		mockUseQuery.mockReturnValue({
			data: {
				calendar: {
					...calendarResponse,
					items: [
						...calendarResponse.items,
						{
							id: 'log-1',
							kind: 'HISTORICAL_RECORD',
							sourceType: 'HIVE_LOG',
							date: '2026-06-16T12:00:00.000Z',
							label: { fallback: 'Log entry' },
							source: {
								apiaryId: 'a1',
								hiveId: 'h1',
								sourceId: 'log-1',
							},
						},
					],
				},
			},
			loading: false,
			error: null,
		})

		renderPreact(<CalendarPage />, container)
		const checkboxes = Array.from(
			container.querySelectorAll<HTMLInputElement>(
				`.${styles.checkboxGroup} input[type="checkbox"]`
			)
		)
		act(() => {
			checkboxes.forEach((checkbox) => {
				if (checkbox.checked) checkbox.click()
			})
		})

		expect(checkboxes.every((checkbox) => !checkbox.checked)).toBe(true)
		expect(
			container.querySelector(`.${styles.grid}`)?.textContent
		).not.toContain('Inspection')
		expect(
			container.querySelector(`.${styles.grid}`)?.textContent
		).not.toContain('Log entry')
	})

	it('keeps chronology items and source links on the chronology tab', () => {
		renderPreact(<CalendarPage />, container)

		expect(container.innerHTML).toContain('Inspection')
		expect(container.innerHTML).not.toContain(
			'/apiaries/a1/hives/h1/inspections/i1'
		)

		const chronologyTab = container.querySelector(
			'#chronology-tab'
		) as HTMLButtonElement
		act(() => {
			chronologyTab.dispatchEvent(new MouseEvent('click', { bubbles: true }))
		})

		expect(container.innerHTML).toContain('Chronology')
		expect(container.innerHTML).toContain(
			'/apiaries/a1/hives/h1/inspections/i1'
		)
	})

	it('renders recency display', () => {
		renderPreact(<CalendarPage />, container)
		expect(container.innerHTML).toContain('Inspection recency')
		expect(container.innerHTML).toContain('Hive')
		expect(container.innerHTML).toContain('1')
	})

	it('shows month labels when a new month starts in the grid', () => {
		renderPreact(<CalendarPage />, container)
		expect(container.innerHTML).toContain('1<span')
		expect(container.innerHTML).toContain('Jun')
		expect(container.innerHTML).toContain('Jul')
	})

	it('shows weekday columns in Saturday-first order and highlights weekend days', () => {
		renderPreact(<CalendarPage />, container)

		const weekdayHeaders = Array.from(
			container.querySelectorAll<HTMLElement>(
				`[aria-label="Calendar month grid"] .${styles.weekdayHeader}`
			)
		)
		const weekdayDates = Array.from(
			{ length: 7 },
			(_, index) => new Date(Date.UTC(2024, 0, 6 + index, 12))
		)
		expect(weekdayHeaders.map((header) => header.textContent)).toEqual(
			weekdayDates.map((date) =>
				formatDateTimeByLocale(date, { weekday: 'short', timeZone: 'UTC' })
			)
		)
		expect(
			weekdayHeaders.map((header) => header.querySelector('abbr')?.title)
		).toEqual(
			weekdayDates.map((date) =>
				formatDateTimeByLocale(date, { weekday: 'long', timeZone: 'UTC' })
			)
		)

		const days = Array.from(
			container.querySelectorAll<HTMLElement>(
				`[aria-label="Calendar month grid"] > .${styles.day}`
			)
		)
		expect(
			days.slice(0, 3).map((day) => day.querySelector('strong')?.textContent)
		).toEqual(['23', '24', '25'])
		expect(days[0].classList.contains(styles.weekend)).toBe(true)
		expect(days[1].classList.contains(styles.weekend)).toBe(true)
		expect(days[2].classList.contains(styles.weekend)).toBe(false)
	})

	describe('custom events', () => {
		const customEvent = {
			id: 'custom-event:7',
			kind: 'USER_EVENT',
			sourceType: 'CUSTOM_EVENT',
			date: '2026-06-10',
			label: { fallback: 'Order frames' },
			source: { sourceType: 'CUSTOM_EVENT', sourceId: '7' },
		}

		beforeEach(() => {
			mockReexecute.mockReset()
			mockAddEvent.mockReset().mockResolvedValue({ data: {} })
			mockDeleteEvent.mockReset().mockResolvedValue({ data: {} })
			mockUseQuery.mockReturnValue({
				data: { calendar: { ...calendarResponse, items: [customEvent] } },
				loading: false,
				error: null,
				reexecuteQuery: mockReexecute,
			} as any)
		})

		const openDay = (day: string) => {
			renderPreact(<CalendarPage />, container)
			act(() => {
				container
					.querySelector<HTMLButtonElement>(
						`button[aria-label="Add event: ${day}"]`
					)!
					.click()
			})
		}

		const submitText = async (text: string) => {
			const textarea = container.querySelector('textarea')!
			await act(async () => {
				textarea.value = text
				textarea.dispatchEvent(new Event('input', { bubbles: true }))
			})
			await act(async () => {
				container
					.querySelector('form')!
					.dispatchEvent(
						new Event('submit', { bubbles: true, cancelable: true })
					)
			})
		}

		it('adds a trimmed event to the clicked day and reloads', async () => {
			openDay('2026-06-12')
			await submitText('  Check feeders ')

			expect(mockAddEvent).toHaveBeenCalledWith({
				event: { date: '2026-06-12', text: 'Check feeders' },
			})
			expect(mockReexecute).toHaveBeenCalledTimes(1)
			expect(container.querySelector('textarea')).toBeNull()
		})

		it('keeps the text when saving fails and ignores blank text', async () => {
			mockAddEvent.mockResolvedValue({ error: new Error('Save failed') })
			openDay('2026-06-12')
			await submitText('   ')
			expect(mockAddEvent).not.toHaveBeenCalled()

			await submitText('Check feeders')
			expect(container.textContent).toContain('Save failed')
			expect(container.querySelector('textarea')?.value).toBe('Check feeders')
			expect(mockReexecute).not.toHaveBeenCalled()
		})

		it('deletes an existing event from its day', async () => {
			openDay('2026-06-10')
			await act(async () => {
				container
					.querySelector<HTMLButtonElement>(
						'button[aria-label="Delete event"]'
					)!
					.click()
			})

			expect(mockDeleteEvent).toHaveBeenCalledWith({ id: '7' })
			expect(mockReexecute).toHaveBeenCalledTimes(1)
		})
	})

	describe('queen stages', () => {
		const stageItem = (
			familyId: string,
			name: string,
			stage: string,
			sourceId?: string
		) => ({
			id: `${familyId}-${stage}`,
			kind: sourceId ? 'HISTORICAL_RECORD' : 'GENERATED_REMINDER',
			sourceType: 'QUEEN_MILESTONE',
			date: '2026-06-10',
			templateKey: stage,
			label: {
				fallback: stage,
				args: JSON.stringify({ queenName: name, stage }),
			},
			source: { sourceType: 'QUEEN_MILESTONE', sourceId, familyId },
		})

		const mockData = (items: any[]) => {
			const calendar = { ...calendarResponse, items }
			mockUseQuery.mockReturnValue({
				data: {
					calendar,
					apiaries: [
						{
							id: 'a1',
							hives: [
								{
									id: 'h1',
									hiveNumber: 1,
									families: [{ id: '5', name: 'Eva' }],
								},
							],
						},
					],
					warehouseQueens: [{ id: '6', name: 'Ada' }],
				},
				loading: false,
				error: null,
				reexecuteQuery: mockReexecute,
			} as any)
		}

		const change = async (selector: string, value: string) => {
			const select = container.querySelector<HTMLSelectElement>(selector)!
			await act(async () => {
				select.value = value
				select.dispatchEvent(new Event('change', { bubbles: true }))
			})
		}

		const openDay = (day: string) =>
			act(() => {
				container
					.querySelector<HTMLButtonElement>(
						`button[aria-label="Add event: ${day}"]`
					)!
					.click()
			})

		const gridText = () =>
			container.querySelector(`.${styles.grid}`)?.textContent

		beforeEach(() => {
			mockReexecute.mockReset()
			mockSetStage.mockReset().mockResolvedValue({ data: {} })
			mockDeleteStage.mockReset().mockResolvedValue({ data: {} })
		})

		it('shows observed and predicted stages and filters them by queen', async () => {
			mockData([
				stageItem('5', 'Eva', 'CUP', '1'),
				stageItem('6', 'Ada', 'MATING'),
			])
			renderPreact(<CalendarPage />, container)
			expect(gridText()).toContain('Eva: Egg in queen cup')
			expect(gridText()).toContain('Ada: Mating flight (forecast)')

			await change('select[aria-label="All queens"]', '5')
			expect(gridText()).toContain('Eva')
			expect(gridText()).not.toContain('Ada')
		})

		it('records a stage for the clicked day', async () => {
			mockData([])
			renderPreact(<CalendarPage />, container)
			await change('select[aria-label="All queens"]', '5')
			expect(container.textContent).toContain('No queen stages in this period')
			openDay('2026-06-12')
			await change('select[aria-label="Select Queen"]', '6')
			await change('select[aria-label="Queen stage"]', 'VIRGIN')
			await act(async () => {
				container
					.querySelector(`.${styles.queenStageForm}`)!
					.dispatchEvent(
						new Event('submit', { bubbles: true, cancelable: true })
					)
			})
			expect(mockSetStage).toHaveBeenCalledWith({
				familyId: '6',
				stage: 'VIRGIN',
				date: '2026-06-12',
			})
			expect(mockReexecute).toHaveBeenCalledTimes(1)
			expect(
				container.querySelector<HTMLSelectElement>(
					'select[aria-label="All queens"]'
				)?.value
			).toBe('6')
		})

		it('lists chronology by date regardless of the source order', () => {
			mockData([
				{ ...stageItem('5', 'Eva', 'LAYING'), date: '2026-07-01' },
				...calendarResponse.items,
			])
			renderPreact(<CalendarPage />, container)
			act(() =>
				container.querySelector<HTMLButtonElement>('#chronology-tab')!.click()
			)
			const titles = Array.from(container.querySelectorAll('article h3')).map(
				(title) => title.textContent
			)
			expect(titles).toEqual([
				'Inspection',
				'Eva: Started laying eggs (forecast)',
			])
		})

		it('does not offer to record a stage on a future day', () => {
			mockData([])
			renderPreact(<CalendarPage />, container)
			openDay('2026-06-25')
			expect(container.querySelector('textarea')).not.toBeNull()
			expect(container.querySelector(`.${styles.queenStageForm}`)).toBeNull()
		})

		it('deletes only observed stages', async () => {
			mockData([
				stageItem('5', 'Eva', 'CUP', '1'),
				stageItem('6', 'Ada', 'MATING'),
			])
			renderPreact(<CalendarPage />, container)
			openDay('2026-06-10')
			const buttons = container.querySelectorAll<HTMLButtonElement>(
				'button[aria-label="Delete event"]'
			)
			expect(buttons).toHaveLength(1)
			await act(async () => buttons[0].click())
			expect(mockDeleteStage).toHaveBeenCalledWith({ id: '1' })
		})
	})

	it('does not render an empty records notice for an empty calendar', () => {
		mockUseQuery.mockReturnValue({
			data: { calendar: { ...calendarResponse, items: [] } },
			loading: false,
			error: null,
		})

		renderPreact(<CalendarPage />, container)
		expect(container.innerHTML).not.toContain('No calendar records found')
	})
})

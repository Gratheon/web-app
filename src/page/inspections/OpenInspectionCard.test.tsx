import { render as renderPreact } from 'preact'
import { act } from 'react-dom/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
	fetchHiveState: vi.fn(),
	complete: vi.fn(),
}))

vi.mock('react-router-dom', () => ({
	Link: ({ children, to }: any) => <a href={to}>{children}</a>,
	useNavigate: () => vi.fn(),
}))
vi.mock('@/shared/translate', () => ({
	default: ({ children }: any) => children,
	useTranslation: (key: string) => key,
}))
vi.mock('./queries', () => ({ fetchHiveState: mocks.fetchHiveState }))
vi.mock('@/page/hiveEdit/hiveTopInfo/completeHiveInspection', () => ({
	completeHiveInspection: mocks.complete,
}))
vi.mock('@/page/hiveEdit/hiveTopInfo/inspectionDates', () => ({
	toDateInputValue: () => '2026-06-10',
}))

import { addHiveToOpenInspection, getOpenInspection } from './openInspection'
import OpenInspectionCard from './OpenInspectionCard'

describe('OpenInspectionCard', () => {
	let container: HTMLDivElement
	const onCompleted = vi.fn()

	const show = () =>
		act(async () => {
			renderPreact(<OpenInspectionCard onCompleted={onCompleted} />, container)
		})
	// Not wrapped in act(): it would postpone the renders this waits for
	const waitForAnalysis = () =>
		vi.waitFor(() =>
			expect(container.textContent?.match(/analysed 1/g)).toHaveLength(2)
		)
	const clickComplete = () =>
		act(async () => {
			const button = [...container.querySelectorAll('button')].find((item) =>
				item.textContent?.includes('Complete Inspection')
			)
			button!.click()
		})

	beforeEach(() => {
		vi.resetAllMocks()
		localStorage.clear()
		addHiveToOpenInspection({ apiaryId: 1, hiveId: 7 }, '2026-06-10')
		addHiveToOpenInspection({ apiaryId: 1, hiveId: 8 }, '2026-06-09')
		mocks.fetchHiveState.mockResolvedValue({
			files: [{ isCellsDetectionComplete: true }],
		})
		container = document.createElement('div')
		document.body.appendChild(container)
	})
	afterEach(() => {
		renderPreact(null, container)
		container.remove()
	})

	it('completes all hives with one shared date', async () => {
		await show()
		await waitForAnalysis()
		await clickComplete()
		await vi.waitFor(() => expect(onCompleted).toHaveBeenCalled())

		expect(mocks.complete.mock.calls).toEqual([
			[7, '2026-06-09'],
			[8, '2026-06-09'],
		])
		expect(getOpenInspection()).toBeNull()
		await vi.waitFor(() =>
			expect(container.textContent).toContain('Inspection completed')
		)
	})

	it('keeps only hives that were not completed after a failure', async () => {
		mocks.complete
			.mockResolvedValueOnce('1')
			.mockRejectedValueOnce(new Error('server is down'))
		await show()
		await waitForAnalysis()
		await clickComplete()
		await vi.waitFor(() => expect(onCompleted).toHaveBeenCalled())

		expect(getOpenInspection()?.hives.map((hive) => hive.hiveId)).toEqual([8])
		await vi.waitFor(() =>
			expect(container.textContent).toContain('server is down')
		)
	})

	it('asks before losing unfinished photo analysis', async () => {
		mocks.fetchHiveState.mockResolvedValue({
			files: [{ isCellsDetectionComplete: false }],
		})
		await show()
		await clickComplete()

		expect(mocks.complete).not.toHaveBeenCalled()
		expect(document.body.textContent).toContain('Complete anyway')
	})

	it('forgets a hive that has no current photos anymore', async () => {
		mocks.fetchHiveState.mockImplementation(async (id: number) => ({
			files: id === 7 ? [] : [{ isCellsDetectionComplete: true }],
		}))
		await show()

		expect(getOpenInspection()?.hives.map((hive) => hive.hiveId)).toEqual([8])
		expect(mocks.complete).not.toHaveBeenCalled()
	})
})

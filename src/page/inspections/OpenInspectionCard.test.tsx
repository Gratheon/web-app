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

import { addHiveToOpenInspection, getOpenInspection } from './openInspection'
import OpenInspectionCard from './OpenInspectionCard'

describe('OpenInspectionCard', () => {
	let container: HTMLDivElement
	const onCompleted = vi.fn()

	const show = () =>
		act(async () => {
			renderPreact(<OpenInspectionCard onCompleted={onCompleted} />, container)
		})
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
		addHiveToOpenInspection({ apiaryId: 1, hiveId: 7 }, '2026-06-09')
		addHiveToOpenInspection({ apiaryId: 1, hiveId: 8 }, '2026-06-09')
		mocks.fetchHiveState.mockResolvedValue({
			files: [{ isCellsDetectionComplete: true }],
		})
		container = document.createElement('div')
		document.body.appendChild(container)
	})
	afterEach(async () => {
		await act(async () => renderPreact(null, container))
		container.remove()
		// Preact flushes effects on the next frame, which must not outlive jsdom
		await new Promise((resolve) => requestAnimationFrame(resolve))
	})

	it('completes all hives with one shared date', async () => {
		await show()
		expect(container.querySelector('input[type="date"]')).toBeNull()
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
		await clickComplete()
		await vi.waitFor(() => expect(onCompleted).toHaveBeenCalled())

		expect(getOpenInspection()?.hives.map((hive) => hive.hiveId)).toEqual([8])
		await vi.waitFor(() =>
			expect(container.textContent).toContain('server is down')
		)
	})

	it('completes without waiting for photo analysis', async () => {
		mocks.fetchHiveState.mockResolvedValue({
			files: [{ isCellsDetectionComplete: false }],
		})
		await show()
		await clickComplete()
		await vi.waitFor(() => expect(onCompleted).toHaveBeenCalled())

		expect(mocks.complete).toHaveBeenCalledTimes(2)
		expect(getOpenInspection()).toBeNull()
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

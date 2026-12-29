import { render as renderPreact } from 'preact'
import { act } from 'react-dom/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ upload: vi.fn(), navigate: vi.fn() }))

vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }))
vi.mock('@/api', () => ({
	useQuery: () => ({
		data: {
			apiaries: [{ id: '1', name: 'Home', hives: [{ id: '7' }] }],
		},
	}),
}))
vi.mock('@/models/hive', () => ({ isEditable: () => true }))
vi.mock('@/models/db', () => ({ db: {} }))
vi.mock('@/shared/translate', () => ({
	default: ({ children }: any) => children,
	useTranslation: (key: string) => key,
}))
vi.mock('./queries', () => ({ APIARIES_QUERY: '' }))
vi.mock('./useFramePhotoUpload', () => ({
	useFramePhotoUpload: () => mocks.upload,
}))
vi.mock('./HivePhotoSlots', () => ({
	default: ({ onPlace }: any) => (
		<button
			id="place"
			onClick={() =>
				onPlace([{ frameSideId: 11, side: 'left', hasPhoto: false }], 11)
			}
		/>
	),
}))

import { toDateInputValue } from '@/page/hiveEdit/hiveTopInfo/inspectionDates'

import PhotoInspectionPage from './photoInspection'
import { addHiveToOpenInspection, getOpenInspection } from './openInspection'

describe('PhotoInspectionPage date', () => {
	let container: HTMLDivElement

	const show = () =>
		act(async () => {
			renderPreact(<PhotoInspectionPage />, container)
		})
	const dateInput = () =>
		container.querySelector<HTMLInputElement>('input[type="date"]')!
	const uploadButton = () =>
		[...container.querySelectorAll('button')].find((item) =>
			item.textContent?.includes('Upload photos')
		)!
	const setDate = (value: string) =>
		act(async () => {
			dateInput().value = value
			dateInput().dispatchEvent(new Event('input', { bubbles: true }))
		})

	beforeEach(() => {
		vi.resetAllMocks()
		localStorage.clear()
		URL.createObjectURL = vi.fn(() => 'blob:photo')
		URL.revokeObjectURL = vi.fn()
		container = document.createElement('div')
		document.body.appendChild(container)
	})
	afterEach(() => {
		renderPreact(null, container)
		container.remove()
	})

	it('defaults to today', async () => {
		await show()
		expect(dateInput().value).toBe(toDateInputValue(new Date()))
	})

	it('keeps and updates the date of the inspection in progress', async () => {
		addHiveToOpenInspection({ apiaryId: 1, hiveId: 7 }, '2026-03-19')
		await show()
		expect(dateInput().value).toBe('2026-03-19')

		await setDate('2026-03-20')
		expect(getOpenInspection()?.date).toBe('2026-03-20')

		await setDate('')
		expect(getOpenInspection()?.date).toBe('2026-03-20')
	})

	it('saves the chosen date, not the photo date, on upload', async () => {
		await show()
		await setDate('2026-06-10')
		await act(async () => {
			container.querySelector<HTMLInputElement>('[type="checkbox"]')!.click()
		})
		await act(async () => {
			const input = container.querySelector('[type="file"]')!
			Object.defineProperty(input, 'files', {
				value: [
					new File(['x'], 'a.jpg', {
						type: 'image/jpeg',
						lastModified: new Date('2026-03-19T12:00:00').getTime(),
					}),
				],
			})
			input.dispatchEvent(new Event('change', { bubbles: true }))
		})
		await act(async () => {
			container.querySelector<HTMLButtonElement>('#place')!.click()
		})

		await setDate('')
		expect(uploadButton().disabled).toBe(true)
		await setDate('2026-06-10')
		await act(async () => uploadButton().click())

		await vi.waitFor(() =>
			expect(mocks.navigate).toHaveBeenCalledWith('/inspections')
		)
		expect(getOpenInspection()?.date).toBe('2026-06-10')
	})
})

import { render } from 'preact'
import { act } from 'react-dom/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import WarehouseQueensCreatePage from './queensCreate'

const navigate = vi.fn()
const addQueen = vi.fn()
const setStage = vi.fn()

vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }))
vi.mock('dexie-react-hooks', () => ({ useLiveQuery: () => null }))
vi.mock('@/models/user', () => ({ getUser: vi.fn() }))
vi.mock('@/shared/queenColorPicker', () => ({ default: () => null }))
vi.mock('@/api', () => ({
	gql: (strings: any) => strings[0],
	useQuery: () => ({
		data: { randomHiveName: 'Eva' },
		loading: false,
		reexecuteQuery: vi.fn(),
	}),
	useMutation: (query: string) => [
		query.includes('setQueenStage') ? setStage : addQueen,
		{ error: null },
	],
}))

describe('WarehouseQueensCreatePage', () => {
	let container: HTMLDivElement

	beforeEach(async () => {
		navigate.mockReset()
		addQueen
			.mockReset()
			.mockResolvedValue({ data: { addWarehouseQueen: { id: '9' } } })
		setStage.mockReset().mockResolvedValue({ data: {} })
		container = document.createElement('div')
		document.body.appendChild(container)
		await act(async () => render(<WarehouseQueensCreatePage />, container))
	})

	afterEach(() => {
		render(null, container)
		container.remove()
	})

	const selectStage = (stage: string) =>
		act(async () => {
			const select = container.querySelector<HTMLSelectElement>('#queen-stage')!
			select.value = stage
			select.dispatchEvent(new Event('change', { bubbles: true }))
		})

	const submit = () =>
		act(async () => {
			container
				.querySelector('form')!
				.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
		})

	it('adds a queen without a stage', async () => {
		await submit()
		expect(addQueen).toHaveBeenCalledTimes(1)
		expect(setStage).not.toHaveBeenCalled()
		expect(navigate).toHaveBeenCalledTimes(1)
	})

	it('retries only the stage when it was not saved', async () => {
		setStage.mockResolvedValueOnce({ error: new Error('failed') })
		await selectStage('CUP')
		await submit()
		expect(navigate).not.toHaveBeenCalled()

		await submit()
		expect(addQueen).toHaveBeenCalledTimes(1)
		expect(setStage).toHaveBeenCalledTimes(2)
		expect(setStage.mock.calls[1][0]).toMatchObject({
			familyId: '9',
			stage: 'CUP',
		})
		expect(navigate).toHaveBeenCalledTimes(1)
	})
})

import { render } from 'preact'
import { act } from 'preact/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
	transfers: [] as any[],
	mutate: vi.fn(),
	error: undefined as any,
}))

vi.mock('@/api', () => ({
	gql: (parts: TemplateStringsArray) => parts.join(''),
	useQuery: () => ({
		data: { hiveTransfers: api.transfers },
		reexecuteQuery: vi.fn(),
	}),
	useMutation: () => [api.mutate, { error: api.error }],
}))
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }))
vi.mock('@/shared/dateFormat', () => ({ default: () => <span>date</span> }))
vi.mock('@/shared/translate', () => ({
	default: ({ children }: { children: any }) => children,
}))

import TransferHiveModal from './TransferHiveModal'

describe('TransferHiveModal', () => {
	let root: HTMLDivElement

	beforeEach(() => {
		api.transfers = []
		api.error = undefined
		api.mutate.mockReset().mockResolvedValue({})
		root = document.createElement('div')
		document.body.appendChild(root)
	})
	afterEach(() => {
		render(null, root)
		root.remove()
	})

	const open = () =>
		act(() => render(<TransferHiveModal hiveId="5" onClose={vi.fn()} />, root))

	it.each(['HIVE', 'COLONY'])('sends the selected scope: %s', async (scope) => {
		await open()
		if (scope === 'COLONY') {
			await act(() =>
				root.querySelector<HTMLInputElement>('input[value="COLONY"]').click()
			)
		}
		expect(root.textContent.includes('The empty hive stays')).toBe(
			scope === 'COLONY'
		)

		const email = root.querySelector<HTMLInputElement>('input[type="email"]')
		await act(() => {
			email.value = ' new@example.com '
			email.dispatchEvent(new Event('input', { bubbles: true }))
		})
		await act(async () => {
			root
				.querySelector('form')
				.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
		})

		expect(api.mutate).toHaveBeenCalledWith({
			hiveId: '5',
			recipientEmail: 'new@example.com',
			scope,
		})
	})

	it('shows what is waiting for acceptance', async () => {
		api.transfers = [
			{ id: '1', hiveId: '5', scope: 'COLONY', status: 'PENDING' },
		]
		await open()

		expect(root.textContent).toContain('The colony stays yours')
		expect(root.querySelector('form')).toBeNull()
	})

	it('explains why a hive without a queen has no colony', async () => {
		api.error = {
			graphQLErrors: [
				{
					message: 'hive has no queen, only the whole hive can be transferred',
				},
			],
		}
		await open()

		expect(root.textContent).toContain('no colony to transfer')
	})
})

import { render } from 'preact'
import { act } from 'preact/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
	query: {} as any,
	mutations: {} as Record<string, any>,
	navigate: vi.fn(),
}))

vi.mock('@/api', () => ({
	gql: (parts: TemplateStringsArray) => parts.join(''),
	useQuery: () => ({ reexecuteQuery: vi.fn(), ...api.query }),
	useMutation: (query: string) => {
		const name = query.match(/mutation (\w+)/)[1]
		return [(api.mutations[name] ??= vi.fn()), {}]
	},
}))
vi.mock('react-router-dom', () => ({
	useNavigate: () => api.navigate,
	useParams: () => ({ token: 'secret' }),
}))
vi.mock('@/metrics', () => ({ default: { trackApiaryCreated: vi.fn() } }))
vi.mock('@/shared/dateFormat', () => ({ default: () => <span>date</span> }))
vi.mock('@/shared/translate', () => ({
	default: ({ children }: { children: any }) => children,
}))

import HiveTransferPage from './index'

const preview = {
	scope: 'HIVE',
	hiveNumber: 5,
	queenName: 'Maya',
	boxCount: 2,
	inspectionCount: 7,
	expiresAt: '2027-01-08T00:00:00Z',
	isOwn: false,
}
const apiaries = [{ id: '10', name: 'Forest' }]

describe('HiveTransferPage', () => {
	let root: HTMLDivElement

	beforeEach(() => {
		api.mutations = {}
		api.navigate.mockReset()
		root = document.createElement('div')
		document.body.appendChild(root)
	})
	afterEach(() => {
		render(null, root)
		root.remove()
	})

	const open = (query: any) => {
		api.query = query
		return act(() => render(<HiveTransferPage />, root))
	}
	const submit = () =>
		act(async () => {
			root
				.querySelector('form')
				.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
		})

	it('accepts the hive into the selected apiary', async () => {
		api.mutations.acceptHiveTransfer = vi
			.fn()
			.mockResolvedValue({ data: { acceptHiveTransfer: { id: '77' } } })
		await open({ data: { hiveTransferPreview: preview, apiaries } })
		expect(root.textContent).toContain('Maya')

		await submit()

		expect(api.mutations.acceptHiveTransfer).toHaveBeenCalledWith({
			token: 'secret',
			apiaryId: '10',
		})
		expect(api.navigate).toHaveBeenCalledWith('/apiaries/10/hives/77', {
			replace: true,
		})
	})

	it('tells that a colony comes without the hive', async () => {
		await open({
			data: { hiveTransferPreview: { ...preview, scope: 'COLONY' }, apiaries },
		})

		expect(root.textContent).toContain('without the hive')
		expect(root.textContent).toContain('Accept colony')
		expect(root.textContent).not.toContain('Hive sections')
	})

	it('creates the first apiary of a newcomer', async () => {
		api.mutations.addApiaryForTransfer = vi
			.fn()
			.mockResolvedValue({ data: { addApiary: { id: '11' } } })
		api.mutations.acceptHiveTransfer = vi
			.fn()
			.mockResolvedValue({ data: { acceptHiveTransfer: { id: '77' } } })
		await open({ data: { hiveTransferPreview: preview, apiaries: [] } })
		expect(root.querySelector('input[name="apiaryName"]')).toBeTruthy()

		await submit()

		expect(api.mutations.addApiaryForTransfer).toHaveBeenCalledTimes(1)
		expect(api.navigate).toHaveBeenCalledWith('/apiaries/11/hives/77', {
			replace: true,
		})
	})

	it('explains the plan limit and keeps the form', async () => {
		api.mutations.acceptHiveTransfer = vi.fn().mockResolvedValue({
			error: {
				graphQLErrors: [{ message: 'hive limit reached for free plan (3)' }],
			},
		})
		await open({ data: { hiveTransferPreview: preview, apiaries } })
		await submit()

		expect(root.textContent).toContain('Your plan does not allow more hives')
		expect(root.querySelector('form')).toBeTruthy()
		expect(api.navigate).not.toHaveBeenCalled()
	})

	it.each([
		['expired link', { data: { hiveTransferPreview: null } }, 'has expired'],
		[
			'own link',
			{ data: { hiveTransferPreview: { ...preview, isOwn: true } } },
			'your own invitation',
		],
		[
			'unavailable server',
			{ data: { hiveTransferPreview: null }, degradedService: true },
			'Something went wrong',
		],
	])('does not offer acceptance: %s', async (_, query, text) => {
		await open(query)

		expect(root.textContent).toContain(text)
		expect(root.querySelector('form')).toBeNull()
	})
})

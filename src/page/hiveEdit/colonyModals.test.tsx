import { render } from 'preact'
import { act } from 'preact/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
	split: vi.fn(),
	refetch: vi.fn(),
	navigate: vi.fn(),
}))

vi.mock('@/api', () => ({
	gql: (parts: TemplateStringsArray) => parts.join(''),
	// Like the server, returns only the requested fields
	useQuery: (query: string) => {
		if (query.includes('randomHiveName')) {
			return { data: { randomHiveName: 'Clara' }, reexecuteQuery: vi.fn() }
		}
		const family = /family \{([^}]*)\}/.exec(query)?.[1] || ''
		return {
			data: {
				apiary: {
					hives: [
						null,
						{
							id: '6',
							hiveNumber: 6,
							boxCount: 1,
							family: {
								race: 'carnica',
								...(/\bname\b/.test(family) ? { name: 'Beatrice' } : {}),
							},
						},
					],
				},
			},
		}
	},
	useMutation: () => [api.split, {}],
	apiClient: {
		query: (...args: unknown[]) => ({ toPromise: () => api.refetch(...args) }),
	},
}))
vi.mock('dexie-react-hooks', async () => {
	const { useEffect, useState } = await import('preact/hooks')
	return {
		useLiveQuery: (load: () => Promise<unknown>, deps: any[], initial: any) => {
			const [value, setValue] = useState(initial)
			useEffect(() => {
				Promise.resolve(load()).then(setValue)
			}, deps)
			return value
		},
	}
})
vi.mock('react-router-dom', () => ({
	useNavigate: () => api.navigate,
	NavLink: () => null,
	Link: () => null,
}))
vi.mock('@/models/user', () => ({
	getUser: () => Promise.resolve({ billingPlan: 'professional', lang: 'en' }),
}))
vi.mock('@/models/hive', () => ({ getHive: () => Promise.resolve(null) }))
vi.mock('@/models/family', () => ({
	getFamilyByHive: () => Promise.resolve(null),
}))
vi.mock('@/models/boxes', () => ({
	getBoxes: () => Promise.resolve([{ id: 1, position: 0, type: 'DEEP' }]),
}))
vi.mock('@/models/hiveLog', () => ({
	addHiveLog: vi.fn(),
	hiveLogActions: { LINEAGE: 'LINEAGE' },
}))
vi.mock('@/models/frameSideFile', () => ({
	getFrameSidePreviewImage: () => Promise.resolve(null),
}))
vi.mock('@/shared/hive', () => ({ default: () => null }))
vi.mock('@/shared/translate', () => ({
	default: ({ children }: { children: any }) => children,
	useTranslation: (text: string) => text,
}))

import JoinColonyModal from './JoinColonyModal'
import SplitHiveModal from './SplitHiveModal'

describe('colony dialogs', () => {
	let root: HTMLDivElement

	beforeEach(() => {
		vi.spyOn(console, 'log').mockReturnValue()
		api.navigate.mockReset()
		api.refetch.mockReset().mockResolvedValue({})
		api.split
			.mockReset()
			.mockResolvedValue({ data: { splitHive: { id: '8' } } })
		root = document.createElement('div')
		document.body.appendChild(root)
	})
	afterEach(() => {
		render(null, root)
		root.remove()
		vi.restoreAllMocks()
	})

	// Lets data of live queries arrive
	const settle = () =>
		act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
	const openSplit = async () => {
		await act(() =>
			render(
				<SplitHiveModal
					isOpen
					onClose={vi.fn()}
					hiveId="5"
					apiaryId="3"
					frames={[
						{ id: 11, position: 1, boxId: 1 },
						{ id: 12, position: 2, boxId: 1 },
					]}
				/>,
				root
			)
		)
		await settle()
	}
	const splitFirstFrame = async () => {
		await act(() => {
			root
				.querySelector('input[type="checkbox"]')
				.parentElement.dispatchEvent(new MouseEvent('click', { bubbles: true }))
		})
		await act(async () =>
			[...root.querySelectorAll('button')]
				.find((button) => button.textContent.includes('Split Colony'))
				.click()
		)
		await settle()
	}

	it('shows queen names of hives to join', async () => {
		await act(async () =>
			render(
				<JoinColonyModal isOpen onClose={vi.fn()} hiveId="5" apiaryId="3" />,
				root
			)
		)

		expect(root.textContent).toContain('#6 Beatrice')
		expect(root.textContent).not.toContain('Unnamed Queen')
	})

	it('ignores hives that failed to load while the dialog is closed', async () => {
		await act(async () =>
			render(
				<JoinColonyModal
					isOpen={false}
					onClose={vi.fn()}
					hiveId="5"
					apiaryId="3"
				/>,
				root
			)
		)

		expect(root.textContent).toBe('')
	})

	it('numbers frames from one when splitting', async () => {
		await openSplit()

		expect(root.textContent.match(/#\d+/g)).toEqual(['#1', '#2'])
	})

	it('reloads the parent hive after a split', async () => {
		await openSplit()
		await splitFirstFrame()

		expect(api.refetch).toHaveBeenCalledWith(
			expect.stringContaining('beeCount'),
			{ id: 5, apiaryId: 3 },
			{ requestPolicy: 'network-only' }
		)
		expect(api.navigate.mock.calls[0][0]).toBe('/apiaries/3/hives/8')
	})

	it('opens the new hive when the parent cannot be reloaded', async () => {
		vi.spyOn(console, 'error').mockReturnValue()
		api.refetch.mockRejectedValue(new Error('offline'))
		await openSplit()
		await splitFirstFrame()

		expect(api.navigate).toHaveBeenCalledOnce()
	})
})

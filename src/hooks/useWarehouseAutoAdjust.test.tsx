import { render } from 'preact'
import { act } from 'preact/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useWarehouseAutoAdjust } from './useWarehouseAutoAdjust'

const mocks = vi.hoisted(() => ({
	autoUpdateFromHives: true,
	mutate: vi.fn(),
}))

vi.mock('@/api', () => ({
	gql: (parts: TemplateStringsArray) => parts.join(''),
	useQuery: () => ({
		data: {
			warehouseSettings: { autoUpdateFromHives: mocks.autoUpdateFromHives },
		},
	}),
	useMutation: (query: string) => [
		(variables: unknown) =>
			mocks.mutate(query.match(/mutation (\w+)/)?.[1], variables),
	],
}))

function renderAutoAdjust() {
	const hooks: ReturnType<typeof useWarehouseAutoAdjust>[] = []
	function Probe({
		onRender,
	}: {
		onRender: (hook: (typeof hooks)[0]) => void
	}) {
		onRender(useWarehouseAutoAdjust())
		return null
	}
	act(() =>
		render(
			<Probe onRender={(hook) => hooks.push(hook)} />,
			document.createElement('div')
		)
	)
	return hooks[hooks.length - 1]
}

describe('useWarehouseAutoAdjust', () => {
	beforeEach(() => {
		mocks.autoUpdateFromHives = true
		mocks.mutate.mockReset().mockResolvedValue({ data: {} })
	})

	it('changes stock by box, so the server can pick its box system', async () => {
		const hook = renderAutoAdjust()

		await hook.increaseWarehouseForBox(7)
		await hook.decreaseWarehouseForBox('8')

		expect(mocks.mutate.mock.calls).toEqual([
			['adjustWarehouseBoxInventory', { boxId: '7', delta: 1 }],
			['adjustWarehouseBoxInventory', { boxId: '8', delta: -1 }],
		])
	})

	it('only takes from stock when automatic updates are on', async () => {
		mocks.autoUpdateFromHives = false
		const hook = renderAutoAdjust()

		await hook.decreaseWarehouseForBox(8)
		expect(mocks.mutate).not.toHaveBeenCalled()

		await hook.increaseWarehouseForBox(7)
		expect(mocks.mutate).toHaveBeenCalledOnce()
	})

	it('reports a failed update without breaking the removal', async () => {
		const consoleError = vi.spyOn(console, 'error').mockReturnValue()
		const error = new Error('section not found')
		mocks.mutate.mockResolvedValue({ error })
		const hook = renderAutoAdjust()

		await hook.increaseWarehouseForBox(7)

		expect(consoleError).toHaveBeenCalledWith(error)
		consoleError.mockRestore()
	})
})

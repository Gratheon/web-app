import 'fake-indexeddb/auto'
import { render } from 'preact'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { schemaObject } from '@/api/schema'
import { syncGraphqlSchemaToIndexDB } from '@/models/db'
import { getFrameSideFile, updateFrameSideFile } from '@/models/frameSideFile'
import { upsertFrameSide } from '@/models/frameSide'
import FrameSide from './frameSide'

const { useQuery } = vi.hoisted(() => ({ useQuery: vi.fn() }))

// dexie-react-hooks resolves to real React under vitest, which cannot render inside Preact
vi.mock('dexie-react-hooks', async () => {
	const { useEffect, useState } = await import('preact/hooks')
	const { liveQuery } = await import('dexie')
	return {
		useLiveQuery: (querier, deps, defaultValue) => {
			const [value, setValue] = useState(defaultValue)
			useEffect(() => {
				const subscription = liveQuery(querier).subscribe(setValue)
				return () => subscription.unsubscribe()
			}, deps)
			return value
		},
	}
})
vi.mock('@/api', () => ({
	gql: (parts: TemplateStringsArray) => parts.join(''),
	useQuery,
	useMutation: () => [vi.fn(), {}],
}))
vi.mock('./uploadFile', () => ({ default: () => <p>upload</p> }))
vi.mock('./frameSideDrawing.tsx', () => ({ default: () => <p>drawing</p> }))
vi.mock('@/metrics', () => ({ default: {} }))
vi.mock('@/shared/translate', () => ({
	default: ({ children }) => children,
	useTranslation: (text: string) => text,
}))

const SIDE = 21
let container: HTMLDivElement

async function show(result: object) {
	useQuery.mockReturnValue({
		data: { hiveFrameSideFile: null },
		loading: false,
		reexecuteQuery: vi.fn(),
		...result,
	})
	await upsertFrameSide({ id: SIDE, frameId: 3 })
	await updateFrameSideFile({ id: SIDE, frameSideId: SIDE, fileId: 7 } as any)
	container = document.body.appendChild(document.createElement('div'))
	render(<FrameSide hiveId={1} frameId={3} frameSideId={SIDE} />, container)
}

describe('FrameSide cached photo', () => {
	beforeAll(async () => {
		await syncGraphqlSchemaToIndexDB(schemaObject)
	})

	afterEach(() => {
		render(null, container)
		container.remove()
	})

	it('is cleared when the backend has no photo anymore', async () => {
		await show({})
		await vi.waitFor(async () =>
			expect(await getFrameSideFile({ frameSideId: SIDE })).toBeUndefined()
		)
	})

	it.each([
		['offline', { degradedService: true }],
		['failed', { error: new Error('image-splitter is down') }],
	])('is kept when the response is %s', async (_, result) => {
		await show(result)
		await new Promise((resolve) => setTimeout(resolve, 100))
		expect(await getFrameSideFile({ frameSideId: SIDE })).toBeTruthy()
	})
})

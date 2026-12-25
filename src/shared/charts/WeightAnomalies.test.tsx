import { render } from 'preact'
import { act } from 'preact/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import WeightAnomalies from './WeightAnomalies'
import type { ExplainedAnomaly } from './anomalies'

const api = vi.hoisted(() => ({
	rules: [] as any[],
	calls: [] as Array<[string, any]>,
}))

vi.mock('@/api', () => ({
	gql: (parts: TemplateStringsArray) => parts.join(''),
	useQuery: () => ({
		data: { alertRules: api.rules },
		reexecuteQuery: vi.fn(),
	}),
	useMutation: (query: string) => [
		async (variables: any) => {
			api.calls.push([/mutation (\w+)/.exec(query)![1], variables])
		},
		{ error: null },
	],
}))
vi.mock('@/shared/translate', () => ({
	default: ({ children }: { children: any }) => children,
	useTranslation: (text: string) => text,
}))
vi.mock('@/shared/messageError', () => ({ default: () => null }))

const anomaly: ExplainedAnomaly = {
	id: '1',
	hiveId: '10',
	metricType: 'WEIGHT',
	kind: 'SUDDEN_LOSS',
	startedAt: '2026-06-10T12:00:00Z',
	changeValue: -2.34,
	feedback: null,
	log: null,
}

describe('WeightAnomalies', () => {
	let container: HTMLDivElement
	const onChange = vi.fn()

	const show = (anomalies: ExplainedAnomaly[]) =>
		act(() => {
			render(
				<WeightAnomalies
					anomalies={anomalies}
					hiveNames={{ '10': 'Hive #7' }}
					selectedApiaryId="3"
					onChange={onChange}
				/>,
				container
			)
		})

	beforeEach(() => {
		api.rules = []
		api.calls = []
		onChange.mockReset()
		container = document.createElement('div')
		document.body.appendChild(container)
	})
	afterEach(() => {
		render(null, container)
		container.remove()
	})

	it('shows the change, the log entry and saves feedback', async () => {
		await show([
			anomaly,
			{
				...anomaly,
				id: '2',
				log: { action: 'INSPECTION', title: 'Spring check', createdAt: '' },
			},
		])
		expect(container.textContent).toContain(
			'Hive #7 Sudden weight loss −2.3 kg'
		)
		expect(container.textContent).toContain('In the hive log: Spring check')

		const select = container.querySelector('select')!
		await act(async () => {
			select.value = 'SWARM'
			select.dispatchEvent(new Event('change', { bubbles: true }))
		})
		expect(api.calls).toEqual([
			['setAnomalyFeedback', { id: '1', feedback: 'SWARM' }],
		])
		expect(onChange).toHaveBeenCalledTimes(1)
	})

	it('turns notifications of the selected apiary on and off', async () => {
		api.rules = [{ id: '5', hiveId: null, apiaryId: '4', enabled: true }]
		await show([])
		const checkbox = () => container.querySelector('input')!
		expect(checkbox().checked).toBe(false)
		await act(async () => checkbox().click())
		expect(api.calls[0][0]).toBe('createAnomalyAlertRule')
		expect(api.calls[0][1].rule).toMatchObject({
			apiaryId: '3',
			metricType: 'ANOMALY',
			conditionType: 'DETECTED',
		})

		api.rules = [{ id: '6', hiveId: null, apiaryId: '3', enabled: true }]
		await show([])
		expect(checkbox().checked).toBe(true)
		await act(async () => checkbox().click())
		expect(api.calls[1]).toEqual(['deleteAnomalyAlertRule', { id: '6' }])
	})
})

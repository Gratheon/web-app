import L from 'leaflet'
import { render } from 'preact'
import { act } from 'preact/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
	apiary: null as any,
	tab: 'position',
	updateNetwork: vi.fn(async (_: any) => ({})),
	updateLocal: vi.fn(async (_: any) => {}),
	addHiveLog: vi.fn(async (_: any) => {}),
}))

vi.mock('dexie-react-hooks', () => ({
	useLiveQuery: (query: any) =>
		String(query).includes('getApiary') ? mocks.apiary : null,
}))
vi.mock('react-router', () => ({ useNavigate: () => vi.fn() }))
vi.mock('react-router-dom', () => ({
	useNavigate: () => vi.fn(),
	useParams: () => ({ id: '1', tab: mocks.tab }),
	NavLink: () => null,
	Link: () => null,
}))
vi.mock('@/api', () => ({
	gql: (parts: any) => parts.join(''),
	useQuery: () => ({
		loading: false,
		data: { apiary: { hives: [{ id: '7' }] } },
	}),
	useMutation: () => [mocks.updateNetwork, {}],
	useUploadMutation: () => [vi.fn(), {}],
}))
vi.mock('@/models/apiary', async (original) => ({
	...((await original()) as any),
	updateApiary: mocks.updateLocal,
}))
vi.mock('@/models/hiveLog', () => ({
	addHiveLog: mocks.addHiveLog,
	hiveLogActions: { LOCATION_MOVE: 'LOCATION_MOVE' },
}))
vi.mock('@/models/user', () => ({ getUser: vi.fn() }))
vi.mock('@/shared/weather', () => ({
	default: ({ lat, lng }: any) => `weather charts ${lat},${lng}`,
}))
vi.mock('./hivePlacement', () => ({ default: () => null }))
vi.mock('./satelliteTab', () => ({
	default: ({ initialLayer }: any) => `satellite layer ${initialLayer}`,
}))
vi.mock('@/shared/translate', () => ({
	default: ({ children }: any) => children,
	useTranslation: (key: string) => key,
}))

import ApiaryEditForm from './index'

const partialApiary = { id: 1, name: 'Home', type: 'STATIC' }
const storedApiary = { ...partialApiary, lat: '58.5', lng: '25.5' }

describe('ApiaryEditForm location', () => {
	let container: HTMLElement
	let markers: any[]
	// Browsers answer geolocation requests asynchronously
	const geolocate = vi.fn((onSuccess: any) => {
		setTimeout(() =>
			onSuccess({
				coords: { latitude: 41.5, longitude: 2.5, accuracy: 10 },
				timestamp: 1,
			})
		)
	})

	const flush = () =>
		act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 30))
		})
	const show = async (apiary: any) => {
		mocks.apiary = apiary
		act(() => render(<ApiaryEditForm />, container))
		await flush()
	}
	const clickLocate = async () => {
		const button = [...container.querySelectorAll('button')].find((item) =>
			item.textContent?.includes('Locate me')
		)!
		await act(async () => button.click())
		await flush()
	}
	const clickTab = async (label: string) => {
		const element = [...container.querySelectorAll('*')].find(
			(item) => !item.children.length && item.textContent === label
		) as HTMLElement
		await act(async () => element.click())
		await flush()
	}
	const dragMarker = async (lat: number, lng: number) => {
		await act(async () => {
			markers.at(-1).setLatLng([lat, lng]).fire('dragend')
		})
		await flush()
	}
	const save = async () => {
		await act(async () => {
			container
				.querySelector('form')!
				.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
		})
		await flush()
		return {
			network: mocks.updateNetwork.mock.calls.at(-1)![0].apiary,
			local: mocks.updateLocal.mock.calls.at(-1)![0],
		}
	}

	beforeEach(() => {
		vi.clearAllMocks()
		mocks.tab = 'position'
		container = document.createElement('div')
		document.body.append(container)
		Object.defineProperty(navigator, 'geolocation', {
			configurable: true,
			value: { getCurrentPosition: geolocate },
		})
		markers = []
		const onAdd = L.Marker.prototype.onAdd
		vi.spyOn(L.Marker.prototype, 'onAdd').mockImplementation(function (
			this: any,
			map: any
		) {
			markers.push(this)
			return onAdd.call(this, map)
		})
	})

	afterEach(() => {
		act(() => render(null, container))
		container.remove()
		vi.restoreAllMocks()
		geolocate.mockClear()
	})

	it('does not locate the user or change coordinates when the map opens', async () => {
		await show(storedApiary)
		const { network, local } = await save()

		expect(geolocate).not.toHaveBeenCalled()
		expect(network).toEqual({ name: 'Home', type: 'STATIC' })
		expect(local).toMatchObject({ lat: '58.5', lng: '25.5' })
		expect(mocks.addHiveLog).not.toHaveBeenCalled()
	})

	it('does not send 0,0 when saved before coordinates are loaded', async () => {
		mocks.tab = 'placement'
		await show(partialApiary)
		const { network, local } = await save()

		expect(network).toEqual({ name: 'Home', type: 'STATIC' })
		expect(local.lat).toBeUndefined()
		expect(local.lng).toBeUndefined()
	})

	it('moves the marker to coordinates that arrive after the form opened', async () => {
		await show(partialApiary)
		await show(storedApiary)

		expect(markers.at(-1).getLatLng()).toMatchObject({ lat: 58.5, lng: 25.5 })
	})

	it('locates the user on every "Locate me" click and saves the result', async () => {
		await show(storedApiary)
		await clickLocate()
		expect(geolocate).toHaveBeenCalledTimes(1)
		await clickLocate()
		expect(geolocate).toHaveBeenCalledTimes(2)

		const { network, local } = await save()
		expect(network).toMatchObject({ lat: '41.5', lng: '2.5' })
		expect(local).toMatchObject({ lat: '41.5', lng: '2.5' })
		expect(mocks.addHiveLog).toHaveBeenCalledTimes(1)
	})

	it('does not locate again when the map tab is reopened', async () => {
		await show(storedApiary)
		await clickLocate()
		await dragMarker(10.5, 20.5)
		await clickTab('Satellite')
		await clickTab('Geo Position')

		expect(geolocate).toHaveBeenCalledTimes(1)
		const { network } = await save()
		expect(network).toMatchObject({ lat: '10.5', lng: '20.5' })
	})

	it('keeps a dragged marker when stored coordinates arrive later', async () => {
		await show(partialApiary)
		await dragMarker(10.5, 20.5)
		await show(storedApiary)

		const { network } = await save()
		expect(network).toMatchObject({ lat: '10.5', lng: '20.5' })
	})

	it('shows weather charts only in the weather tab', async () => {
		await show(storedApiary)
		expect(container.textContent).not.toContain('weather charts')

		await clickTab('Weather')
		expect(container.textContent).toContain('weather charts 58.5,25.5')
		expect(container.textContent).not.toContain('Locate me')
	})

	it('opens old moisture links as a layer of the satellite tab', async () => {
		mocks.tab = 'moisture'
		await show(storedApiary)

		expect(container.textContent).toContain('satellite layer moisture')
	})

	it('asks for a location in the weather tab when coordinates are missing', async () => {
		mocks.tab = 'weather'
		await show(partialApiary)

		expect(container.textContent).not.toContain('weather charts')
		expect(container.textContent).toContain('Set the apiary location')
	})

	it('shows an icon-only photo upload next to the form', async () => {
		await show(storedApiary)

		const input = container.querySelector('input[type="file"]')!
		expect(input.getAttribute('aria-label')).toBe('Upload apiary photo')
		expect(input.closest('label')!.textContent).toBe('')
		expect(input.closest('form')).toBeNull()
		expect(container.querySelector('[aria-label="Delete photo"]')).toBeNull()
	})

	it('shows the stored photo with replace and delete controls', async () => {
		await show({ ...storedApiary, photoUrl: 'http://localhost/photo.jpg' })

		const input = container.querySelector('input[type="file"]')!
		expect(input.getAttribute('aria-label')).toBe('Replace apiary photo')
		expect(input.closest('label')!.querySelector('img')!.src).toBe(
			'http://localhost/photo.jpg'
		)
		expect(
			container.querySelector('[aria-label="Delete photo"]')
		).not.toBeNull()
	})
})

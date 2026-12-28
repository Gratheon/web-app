import { satelliteUri } from '@/uri'

export type LayerId = 'color' | 'vegetation' | 'moisture' | 'bloom' | 'water'

export type LayerScale = {
	id: LayerId
	stops: [value: number, color: string][]
}

export type Scene = { id: string; date: string; clear: number; snow: number }

export type SceneList = {
	bounds: [[number, number], [number, number]]
	layers: LayerScale[]
	scenes: Scene[]
}

function getLocationQuery(lat: number, lng: number) {
	return new URLSearchParams({ lat: lat.toFixed(3), lng: lng.toFixed(3) })
}

export async function loadScenes(
	lat: number,
	lng: number,
	signal?: AbortSignal
): Promise<SceneList> {
	const response = await fetch(
		`${satelliteUri()}/scenes?${getLocationQuery(lat, lng)}`,
		{ signal }
	)
	if (!response.ok) throw new Error('Satellite images are unavailable')
	return response.json()
}

export function getImageUrl(
	scene: Scene,
	layer: LayerId,
	lat: number,
	lng: number
) {
	return `${satelliteUri()}/images/${scene.id}/${layer}.png?${getLocationQuery(lat, lng)}`
}

export function getGradient({ stops }: LayerScale) {
	const first = stops[0][0]
	const range = stops[stops.length - 1][0] - first
	const colors = stops.map(
		([value, color]) =>
			`${color} ${Math.round(((value - first) / range) * 100)}%`
	)
	return `linear-gradient(to right, ${colors.join(', ')})`
}

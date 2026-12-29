import { useEffect, useState } from 'react'
import {
	Circle,
	CircleMarker,
	ImageOverlay,
	MapContainer,
	TileLayer,
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

import Loader from '@/shared/loader'
import ErrorMsg from '@/shared/messageError'
import { Tab, TabBar } from '@/shared/tab'
import TimelineSlider from '@/shared/timelineSlider'
import T, { useTranslation } from '@/shared/translate'

import { RADIUS_METERS } from '../pollinationTab/geometry'
import {
	getGradient,
	getImageUrl,
	getMonthTicks,
	loadScenes,
	type LayerId,
	type SceneList,
} from './scenes'
import styles from './style.module.less'

const LAYERS: {
	id: LayerId
	name: any
	hint: any
	low?: any
	high?: any
}[] = [
	{
		id: 'color',
		name: <T>Photo</T>,
		hint: <T>Natural colors, as seen from space</T>,
	},
	{
		id: 'vegetation',
		name: <T>Vegetation</T>,
		hint: <T>Dense green plants are dark green, bare soil is brown</T>,
		low: <T>Bare soil</T>,
		high: <T>Dense plants</T>,
	},
	{
		id: 'moisture',
		name: <T>Plant moisture</T>,
		hint: <T>Plants in dry areas usually give less nectar</T>,
		low: <T>Dry</T>,
		high: <T>Moist</T>,
	},
	{
		id: 'bloom',
		name: <T>Yellow bloom</T>,
		hint: (
			<T>
				Fields that look yellow from space, such as rapeseed in bloom. Pick a
				date in the blooming season
			</T>
		),
		low: <T>Weak</T>,
		high: <T>Strong</T>,
	},
	{
		id: 'water',
		name: <T>Open water</T>,
		hint: <T>Lakes, ponds and rivers wider than about 10 m</T>,
		low: <T>Shallow or mixed</T>,
		high: <T>Open water</T>,
	},
]

function formatDate(date: string) {
	return new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
		day: 'numeric',
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC',
	})
}

type SatelliteTabProps = {
	lat: number
	lng: number
	initialLayer?: LayerId
	hasEstonianPhoto?: boolean
}

export default function SatelliteTab({
	lat,
	lng,
	initialLayer = 'color',
	hasEstonianPhoto = false,
}: SatelliteTabProps) {
	const dateLabel = useTranslation('Date')
	const [sceneList, setSceneList] = useState<SceneList | null>(null)
	const [error, setError] = useState<Error | null>(null)
	const [layerId, setLayerId] = useState<LayerId>(initialLayer)
	const [sceneIndex, setSceneIndex] = useState(0)
	const [opacity, setOpacity] = useState(1)
	const [settledUrl, setSettledUrl] = useState('')
	const [failedUrl, setFailedUrl] = useState('')
	const [imageUrl, setImageUrl] = useState('')

	useEffect(() => {
		setSceneList(null)
		setError(null)
		if (!lat || !lng) return

		const controller = new AbortController()
		loadScenes(lat, lng, controller.signal)
			.then((loaded) => {
				if (controller.signal.aborted) return
				setSceneList(loaded)
				setSceneIndex(Math.max(loaded.scenes.length - 1, 0))
			})
			.catch((loadError) => {
				if (!controller.signal.aborted) setError(loadError)
			})
		return () => controller.abort()
	}, [lat, lng])

	const scene = sceneList?.scenes[sceneIndex]
	const nextUrl = scene ? getImageUrl(scene, layerId, lat, lng) : ''

	useEffect(() => {
		const timer = setTimeout(() => setImageUrl(nextUrl), 250)
		return () => clearTimeout(timer)
	}, [nextUrl])

	if (!lat || !lng) {
		return (
			<div className={styles.message}>
				<T>Set the apiary location to see satellite images</T>
			</div>
		)
	}
	if (error) return <ErrorMsg error={error} />
	if (!sceneList) return <Loader />
	if (!scene) {
		return (
			<div className={styles.message}>
				<T>There are no cloudless satellite images for the last year</T>
			</div>
		)
	}

	const layer = LAYERS.find(({ id }) => id === layerId)!
	const scale = sceneList.layers.find(({ id }) => id === layerId)
	const failed = failedUrl === nextUrl
	const loading = !failed && settledUrl !== nextUrl

	return (
		<div className={styles.container}>
			<TabBar variant="rounded">
				{LAYERS.map(({ id, name }) => (
					<Tab
						key={id}
						variant="rounded"
						isSelected={id === layerId}
						onClick={() => setLayerId(id)}
					>
						{name}
					</Tab>
				))}
			</TabBar>

			<div className={styles.controls}>
				<div className={styles.date}>
					<strong>{formatDate(scene.date)}</strong>
					<TimelineSlider
						value={sceneIndex}
						max={sceneList.scenes.length - 1}
						months={getMonthTicks(sceneList.scenes)}
						label={dateLabel}
						valueText={formatDate(scene.date)}
						onChange={setSceneIndex}
					/>
				</div>
				<label className={styles.opacity}>
					<T>Opacity</T>
					<input
						type="range"
						min={0}
						max={1}
						step={0.05}
						value={opacity}
						onInput={(event: any) => setOpacity(+event.target.value)}
					/>
				</label>
			</div>

			<div className={styles.mapArea} aria-busy={loading}>
				<MapContainer
					key={`${lat},${lng}`}
					className={styles.map}
					center={[lat, lng]}
					zoom={13}
				>
					{hasEstonianPhoto ? (
						<TileLayer
							url="https://tiles.maaamet.ee/tm/tms/1.0.0/foto@GMC/{z}/{x}/{y}.png"
							tms
							attribution="Aerial photo: Maa- ja Ruumiamet"
						/>
					) : (
						<TileLayer
							url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
							attribution="&copy; OpenStreetMap contributors"
						/>
					)}
					{imageUrl && (
						<ImageOverlay
							key={imageUrl}
							url={imageUrl}
							bounds={sceneList.bounds}
							opacity={opacity}
							attribution="Contains modified Copernicus Sentinel data"
							eventHandlers={{
								load: () => {
									setSettledUrl(imageUrl)
									setFailedUrl('')
								},
								error: () => setFailedUrl(imageUrl),
							}}
						/>
					)}
					<Circle
						center={[lat, lng]}
						radius={RADIUS_METERS}
						interactive={false}
						pathOptions={{ color: 'white', weight: 2, fill: false }}
					/>
					<CircleMarker
						center={[lat, lng]}
						radius={6}
						interactive={false}
						pathOptions={{ color: 'white', fillColor: 'black', fillOpacity: 1 }}
					/>
				</MapContainer>
				{loading && (
					<div className={styles.loading}>
						<Loader size={0} />
					</div>
				)}
			</div>

			{failed && (
				<div className={styles.message}>
					<T>Could not load this image, try another date</T>
				</div>
			)}

			{layerId !== 'color' && scene.snow > 0.5 && (
				<div className={styles.message}>
					<T>The ground is covered with snow, pick another date</T>
				</div>
			)}

			<div className={styles.legend}>
				{scale && scale.stops.length > 0 && (
					<div className={styles.scale}>
						<span>{layer.low}</span>
						<span
							className={styles.gradient}
							style={{ background: getGradient(scale) }}
						/>
						<span>{layer.high}</span>
					</div>
				)}
				<span>{layer.hint}</span>
			</div>
		</div>
	)
}

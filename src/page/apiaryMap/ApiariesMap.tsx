import { useEffect, useMemo } from 'react'
import { divIcon, latLngBounds } from 'leaflet'
import {
	Circle,
	MapContainer,
	Marker,
	Polyline,
	Popup,
	TileLayer,
	Tooltip,
	useMap,
} from 'react-leaflet'
import { Link } from 'react-router-dom'
import 'leaflet/dist/leaflet.css'

import T from '@/shared/translate'

import type { Point } from './coverage'
import styles from './styles.module.less'

export type MapApiary = Point & { id: string; name: string; hiveCount: number }

type ApiariesMapProps = {
	apiaries: MapApiary[]
	radiusKm: number
	/** Ids of apiaries in the order they are visited */
	routeIds: string[]
	routeLine: Point[]
	userLocation: Point | null
}

function FitBounds({ points }: { points: Point[] }) {
	const map = useMap()
	// Refit only when places change, not on every refetch: the user may have zoomed in
	const key = points.map(({ lat, lng }) => `${lat},${lng}`).join(';')
	useEffect(() => {
		if (!points.length) return
		map.fitBounds(latLngBounds(points.map(({ lat, lng }) => [lat, lng])), {
			padding: [50, 50],
			maxZoom: 13,
		})
	}, [map, key])
	return null
}

function ApiaryMarker({ apiary, stop }: { apiary: MapApiary; stop: number }) {
	const icon = useMemo(
		() =>
			divIcon({
				className: stop ? `${styles.marker} ${styles.stop}` : styles.marker,
				html: stop ? String(stop) : '',
				iconSize: stop ? [28, 28] : [18, 18],
			}),
		[stop]
	)

	return (
		<Marker position={apiary} icon={icon} alt={apiary.name}>
			<Tooltip direction="top" offset={[0, -12]}>
				{apiary.name}
			</Tooltip>
			<Popup>
				<Link to={`/apiaries/${apiary.id}`}>{apiary.name}</Link>
				<br />
				{apiary.hiveCount} <T>hives</T>
			</Popup>
		</Marker>
	)
}

export default function ApiariesMap({
	apiaries,
	radiusKm,
	routeIds,
	routeLine,
	userLocation,
}: ApiariesMapProps) {
	const points = userLocation ? [...apiaries, userLocation] : apiaries

	return (
		<MapContainer className={styles.map} center={apiaries[0]} zoom={12}>
			<TileLayer
				url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
				attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
				maxZoom={19}
			/>
			<FitBounds points={points} />
			{apiaries.map((apiary) => (
				<Circle
					key={`${apiary.id}-${radiusKm}`}
					center={apiary}
					radius={radiusKm * 1000}
					interactive={false}
					pathOptions={{ color: 'green', weight: 1, fillOpacity: 0.15 }}
				/>
			))}
			{routeLine.length > 1 && (
				<Polyline
					positions={routeLine}
					interactive={false}
					pathOptions={{ color: '#1976d2', weight: 3, dashArray: '6 8' }}
				/>
			)}
			{apiaries.map((apiary) => (
				<ApiaryMarker
					key={apiary.id}
					apiary={apiary}
					stop={routeIds.indexOf(apiary.id) + 1}
				/>
			))}
			{userLocation && (
				<Marker
					position={userLocation}
					icon={divIcon({
						className: `${styles.marker} ${styles.user}`,
						iconSize: [18, 18],
					})}
				>
					<Tooltip direction="top" offset={[0, -12]}>
						<T>My location</T>
					</Tooltip>
				</Marker>
			)}
		</MapContainer>
	)
}

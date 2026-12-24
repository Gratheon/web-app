import React, { useEffect, useRef, useMemo } from 'react'
import { Icon } from 'leaflet'
import {
	MapContainer,
	TileLayer,
	Marker,
	Popup,
	LayerGroup,
	Circle,
	useMapEvents,
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { useMap } from 'react-leaflet'

//@ts-ignore
import iconUrl from './images/marker-icon.png'
//@ts-ignore
import iconRetinaUrl from './images/marker-icon-2x.png'

type LocationMarkerProps = {
	onMarkerSet: any
	lat: number
	lng: number
	/** Increment to request the user's current location */
	locateRequest: number
}

function LocationMarker({
	onMarkerSet,
	lat,
	lng,
	locateRequest = 0,
}: LocationMarkerProps) {
	// Stable reference: a new object would make leaflet reset the marker mid-drag
	const position = useMemo(() => ({ lat, lng }), [lat, lng])
	const markerRef = useRef(null)
	const map = useMapEvents({
		// click() {
		// 	map.locate()
		// },
		locationfound(e) {
			map.flyTo(e.latlng, map.getZoom())

			onMarkerSet(e.latlng, map.getZoom())
		},
	})

	// Never locate on mount (including remounts after a tab switch):
	// the result replaces the stored apiary coordinates
	const handledRequest = useRef(locateRequest)
	useEffect(() => {
		if (locateRequest === handledRequest.current) return
		handledRequest.current = locateRequest
		map.locate()
	}, [locateRequest])

	const eventHandlers = useMemo(
		() => ({
			dragend() {
				const marker: any = markerRef.current

				if (marker !== null) {
					onMarkerSet(marker.getLatLng(), map.getZoom())
				}
			},
		}),
		[]
	)

	return (
		<Marker
			position={position}
			draggable={true}
			eventHandlers={eventHandlers}
			ref={markerRef}
			icon={
				new Icon({
					iconUrl,
					iconRetinaUrl,
					placement: 'center',
					iconSize: [12, 20],
					iconAnchor: [6, 10],
					popupAnchor: [0, 0],
				})
			}
		>
			<Popup>You are here</Popup>
		</Marker>
	)
}

type MapProps = {
	lat: number
	lng: number
	/** Increment to request the user's current location */
	locateRequest: number
	onMarkerSet: CallableFunction
}

const Map = ({ lat = null, lng = null, locateRequest = 0, onMarkerSet }) => {
	if (lat === '' || isNaN(lat)) return
	if (lng === '' || isNaN(lng)) return

	return (
		<div>
			<MapContainer
				style={{ width: '100%', height: 400 }}
				center={[lat, lng]}
				zoom={15}
				zoomControl={true}
				dragging={true}
				scrollWheelZoom={true}
				whenReady={() => {
					if (typeof window !== 'undefined') {
						window.dispatchEvent(new Event('resize'))
					}
				}}
			>
				<ChangeView center={[lat, lng]} />
				<TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
				<LocationMarker
					locateRequest={locateRequest}
					onMarkerSet={onMarkerSet}
					lat={lat}
					lng={lng}
				/>

				<LayerGroup>
					<Circle
						center={[lat, lng]}
						opacity={0.5}
						fillOpacity={0.3}
						pathOptions={{ fillColor: 'orange', color: 'orange' }}
						radius={1000}
					/>
					<Circle
						center={[lat, lng]}
						opacity={0.5}
						pathOptions={{ fillColor: 'green', color: 'green' }}
						radius={3000}
					/>
				</LayerGroup>
			</MapContainer>
		</div>
	)
}

const ChangeView = ({ center }: { center: any }) => {
	const map = useMap()
	map.setView(center)
	return null
}

export default Map

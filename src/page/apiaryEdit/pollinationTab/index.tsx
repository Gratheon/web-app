import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Layer, PathOptions } from 'leaflet'
import {
	Circle,
	CircleMarker,
	GeoJSON,
	MapContainer,
	TileLayer,
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

import { getUserLanguage } from '@/models/translationService'
import { getUser } from '@/models/user'
import Loader from '@/shared/loader'
import ErrorMsg from '@/shared/messageError'
import T from '@/shared/translate'

import BloomFlower from './BloomFlower'
import { getWikipediaUrl, isBlooming, type MonthDay } from './crops'
import {
	getBloomingHectares,
	getPeakHectares,
	loadFields,
	summarizeCrops,
	type FieldMap,
	type FieldProperties,
} from './fields'
import { RADIUS_METERS } from './geometry'
import { findRegions } from './regions'
import { getInitialWeek, weekToDate, weekToMonthDay } from './season'
import SeasonSlider from './SeasonSlider'
import styles from './style.module.less'

function formatDay(date: Date) {
	return date.toLocaleDateString(undefined, {
		day: 'numeric',
		month: 'long',
		timeZone: 'UTC',
	})
}

function formatMonthDay(day: MonthDay) {
	return formatDay(new Date(`2025-${day}T00:00:00Z`))
}

function getFieldStyle(field: FieldProperties, day: MonthDay): PathOptions {
	if (!field.crop) {
		return { color: '#757575', weight: 1, opacity: 0.4, fillOpacity: 0.05 }
	}
	const blooming = isBlooming(field.crop, day)
	return {
		color: field.crop.color,
		weight: blooming ? 2 : 1,
		opacity: blooming ? 1 : 0.6,
		fillOpacity: blooming ? 0.75 : 0.12,
	}
}

function bindFieldTooltip(feature: { properties: unknown }, layer: Layer) {
	const field = feature.properties as FieldProperties
	// A text node, because the crop name comes from an external service
	const content = document.createElement('span')
	content.textContent = [
		field.crop?.name,
		field.declaredName,
		`${field.hectares.toFixed(1)} ha`,
	]
		.filter(Boolean)
		.join(' · ')
	layer.bindTooltip(content, { sticky: true })
}

type PollinationTabProps = {
	lat: number
	lng: number
}

export default function PollinationTab({ lat, lng }: PollinationTabProps) {
	const [fieldMap, setFieldMap] = useState<FieldMap | null>(null)
	const [error, setError] = useState<Error | null>(null)
	const [week, setWeek] = useState(() => getInitialWeek(new Date()))
	const user = useLiveQuery(() => getUser(), [], null)
	const lang = getUserLanguage(user)
	const regions = useMemo(() => findRegions(lat, lng), [lat, lng])

	useEffect(() => {
		setFieldMap(null)
		setError(null)
		if (regions.length === 0) return

		const controller = new AbortController()
		loadFields(regions, lat, lng, controller.signal)
			.then((loaded) => {
				if (!controller.signal.aborted) setFieldMap(loaded)
			})
			.catch((loadError) => {
				if (!controller.signal.aborted) setError(loadError)
			})
		return () => controller.abort()
	}, [lat, lng, regions])

	const day = weekToMonthDay(week)
	const summary = useMemo(
		() => (fieldMap ? summarizeCrops(fieldMap.fields, day) : []),
		[fieldMap, day]
	)

	if (regions.length === 0) {
		return (
			<div className={styles.message}>
				<T>
					Flowering map is available for apiaries in Estonia, Latvia, Denmark,
					the Netherlands and France for now
				</T>
			</div>
		)
	}
	if (error) return <ErrorMsg error={error} />
	if (!fieldMap) return <Loader />

	const { fields, year, attributions } = fieldMap
	if (fields.features.length === 0) {
		return (
			<div className={styles.message}>
				<T>There is no field data for this location</T>
			</div>
		)
	}

	const bloomingHectares = getBloomingHectares(summary, day)
	const peakHectares = getPeakHectares(summary)

	return (
		<div className={styles.container}>
			<div className={styles.season}>
				<strong>{formatDay(weekToDate(week))}</strong>
				<SeasonSlider
					week={week}
					valueText={formatDay(weekToDate(week))}
					onChange={setWeek}
				/>
				<div className={styles.bloom}>
					<BloomFlower
						openness={peakHectares > 0 ? bloomingHectares / peakHectares : 0}
					/>
					<span>
						<T>In bloom</T>: {bloomingHectares.toFixed(0)} ha
					</span>
				</div>
			</div>

			<MapContainer
				key={`${lat},${lng}`}
				className={styles.map}
				center={[lat, lng]}
				zoom={13}
				preferCanvas
			>
				<TileLayer
					url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
					attribution={`&copy; OpenStreetMap contributors, fields: ${attributions.join(
						', '
					)}`}
				/>
				<Circle
					center={[lat, lng]}
					radius={RADIUS_METERS}
					interactive={false}
					pathOptions={{ color: 'green', weight: 2, fill: false }}
				/>
				<GeoJSON
					data={fields}
					style={(feature) => getFieldStyle(feature.properties, day)}
					onEachFeature={bindFieldTooltip}
				/>
				<CircleMarker
					center={[lat, lng]}
					radius={6}
					interactive={false}
					pathOptions={{ color: 'white', fillColor: 'black', fillOpacity: 1 }}
				/>
			</MapContainer>

			{summary.length === 0 ? (
				<div className={styles.message}>
					<T>No nectar crops are declared within 3 km</T>
				</div>
			) : (
				<table className={styles.table}>
					<thead>
						<tr>
							<th>
								<T>Crop</T>
							</th>
							<th>
								<T>Area, ha</T>
							</th>
							<th>
								<T>Honey, kg/ha</T>
							</th>
							<th>
								<T>Bloom period</T>
							</th>
						</tr>
					</thead>
					<tbody>
						{summary.map(({ crop, hectares, blooming }) => (
							<tr key={crop.id} className={blooming ? styles.blooming : ''}>
								<td>
									<span
										className={styles.swatch}
										style={{ background: crop.color }}
									/>
									<a
										href={getWikipediaUrl(crop, lang)}
										target="_blank"
										rel="noopener noreferrer"
									>
										<T>{crop.name}</T>
									</a>
								</td>
								<td>{hectares.toFixed(1)}</td>
								<td>{crop.honey ?? '—'}</td>
								<td>
									{formatMonthDay(crop.from)} – {formatMonthDay(crop.to)}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			)}

			<p className={styles.note}>
				{year && (
					<>
						<T>Fields declared in</T> {year}.{' '}
					</>
				)}
				<T>
					Bloom periods are typical for the country and shift with weather and
					sowing time. Hay fields may be mown before they bloom.
				</T>
			</p>
		</div>
	)
}

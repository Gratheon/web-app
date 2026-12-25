import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { gql, useQuery } from '@/api'
import Button from '@/shared/button'
import InfoIcon from '@/shared/infoIcon'
import Loader from '@/shared/loader'
import ErrorMsg from '@/shared/messageError'
import T, { useTranslation } from '@/shared/translate'

import ApiariesMap, { type MapApiary } from './ApiariesMap'
import { getCoverage, parseLocation, type Point } from './coverage'
import { getDirectionsUrls, getRouteLength, planRoute } from './route'
import styles from './styles.module.less'

const APIARY_MAP_QUERY = gql`
	query apiaryMap {
		apiaries {
			id
			name
			type
			lat
			lng
			hives {
				id
			}
		}
	}
`

const RADIUS_OPTIONS_KM = [1, 2, 3, 5]
const MY_LOCATION = 'my-location'

/** Google Maps accepts up to 9 stops between the ends of a route, 3 on phones */
function getMaxWaypoints() {
	return window.matchMedia?.('(pointer: coarse)').matches ? 3 : 9
}

export default function ApiaryMapPage() {
	const { data, loading, error, errorNetwork } = useQuery(APIARY_MAP_QUERY)
	const [radiusKm, setRadiusKm] = useState(3)
	const [skippedIds, setSkippedIds] = useState<string[]>([])
	const [startId, setStartId] = useState('')
	const [isRoundTrip, setRoundTrip] = useState(true)
	const [userLocation, setUserLocation] = useState<Point | null>(null)
	const [isLocating, setLocating] = useState(false)
	const [isLocationFailed, setLocationFailed] = useState(false)
	const myLocationLabel = useTranslation('My location')

	const { located, unlocated } = useMemo(() => {
		const located: MapApiary[] = []
		const unlocated: { id: string; name: string }[] = []
		for (const apiary of (data?.apiaries || []).filter(Boolean)) {
			const id = String(apiary.id)
			const name = apiary.name || `#${id}`
			const location = parseLocation(apiary)
			if (location) {
				const hiveCount = (apiary.hives || []).filter(Boolean).length
				located.push({ id, name, hiveCount, ...location })
			} else {
				unlocated.push({ id, name })
			}
		}
		return { located, unlocated }
	}, [data])

	const coverage = useMemo(
		() => getCoverage(located, radiusKm),
		[located, radiusKm]
	)

	const { route, line } = useMemo(() => {
		const selected = located.filter(({ id }) => !skippedIds.includes(id))
		const start =
			startId === MY_LOCATION && userLocation
				? { id: MY_LOCATION, ...userLocation }
				: (selected.find(({ id }) => id === startId) ?? selected[0])
		if (!start) return { route: [], line: [] }

		const stops: (Point & { id: string })[] = [
			start,
			...selected.filter(({ id }) => id !== start.id),
		]
		const route = planRoute(stops, isRoundTrip)
		const isClosed = isRoundTrip && route.length > 1
		return { route, line: isClosed ? [...route, route[0]] : route }
	}, [located, skippedIds, startId, userLocation, isRoundTrip])

	const routeIds = route.map(({ id }) => id).filter((id) => id !== MY_LOCATION)
	const directionUrls = getDirectionsUrls(line, getMaxWaypoints())
	// Visited apiaries go first, in the order of the route
	const listed = [
		...routeIds.map((id) => located.find((apiary) => apiary.id === id)!),
		...located.filter(({ id }) => !routeIds.includes(id)),
	]

	function toggle(id: string) {
		setSkippedIds((ids) =>
			ids.includes(id) ? ids.filter((skipped) => skipped !== id) : [...ids, id]
		)
	}

	function startFromMyLocation() {
		setLocationFailed(false)
		if (!navigator.geolocation) {
			setLocationFailed(true)
			return
		}
		setLocating(true)
		navigator.geolocation.getCurrentPosition(
			({ coords }) => {
				setUserLocation({ lat: coords.latitude, lng: coords.longitude })
				setStartId(MY_LOCATION)
				setLocating(false)
			},
			() => {
				setLocationFailed(true)
				setLocating(false)
			},
			{ timeout: 15000 }
		)
	}

	return (
		<main className={styles.page}>
			<header className={styles.header}>
				<h1>
					<T>Apiary map</T>
					<InfoIcon>
						<p>
							<T>
								Circles show the area where bees of each apiary forage. Bees
								usually fly up to 3 km, but prefer closer flowers.
							</T>
						</p>
						<p>
							<T>
								Overlap is the share of foraging area that apiaries take from
								each other. The higher it is, the more colonies compete for the
								same flowers.
							</T>
						</p>
					</InfoIcon>
				</h1>
				<label className={styles.field}>
					<T>Foraging radius</T>
					<select
						value={radiusKm}
						onChange={(event: any) => setRadiusKm(Number(event.target.value))}
					>
						{RADIUS_OPTIONS_KM.map((km) => (
							<option key={km} value={km}>
								{km} km
							</option>
						))}
					</select>
				</label>
			</header>

			<ErrorMsg error={error || errorNetwork} />
			{loading && !data && <Loader />}

			{data && !located.length && (
				<p className={styles.hint}>
					<T>Set the location of your apiaries to see them on the map.</T>
				</p>
			)}

			{located.length > 0 && (
				<div className={styles.layout}>
					<ApiariesMap
						apiaries={located}
						radiusKm={radiusKm}
						routeIds={routeIds}
						routeLine={line}
						userLocation={userLocation}
					/>

					<div className={styles.side}>
						<dl className={styles.stats}>
							<div>
								<dt>
									<T>Covered area</T>
								</dt>
								<dd>{Math.round(coverage.areaKm2)} km²</dd>
							</div>
							<div>
								<dt>
									<T>Overlap</T>
								</dt>
								<dd>{Math.round(coverage.overlap * 100)}%</dd>
							</div>
						</dl>

						<section className={styles.route}>
							<h2>
								<T>Route</T>
							</h2>
							<label className={styles.field}>
								<T>Start from</T>
								<select
									value={route[0]?.id ?? ''}
									onChange={(event: any) => setStartId(event.target.value)}
								>
									{userLocation && (
										<option value={MY_LOCATION}>{myLocationLabel}</option>
									)}
									{located
										.filter(({ id }) => !skippedIds.includes(id))
										.map(({ id, name }) => (
											<option key={id} value={id}>
												{name}
											</option>
										))}
								</select>
							</label>
							<Button
								color="white"
								size="small"
								loading={isLocating}
								onClick={startFromMyLocation}
							>
								<T>Start from my location</T>
							</Button>
							{isLocationFailed && (
								<p className={styles.hint} role="alert">
									<T>Could not get your location. Check browser permissions.</T>
								</p>
							)}
							<label className={styles.checkbox}>
								<input
									type="checkbox"
									checked={isRoundTrip}
									onChange={() => setRoundTrip((value) => !value)}
								/>
								<T>Return to the start</T>
							</label>

							<ul className={styles.stops}>
								{listed.map(({ id, name, hiveCount }) => {
									const stop = routeIds.indexOf(id) + 1
									return (
										<li key={id}>
											<label className={styles.checkbox}>
												<input
													type="checkbox"
													checked={stop > 0}
													onChange={() => toggle(id)}
												/>
												<span className={styles.number}>{stop || ''}</span>
												<span className={styles.name}>{name}</span>
											</label>
											<small>
												{hiveCount} <T>hives</T>
											</small>
										</li>
									)
								})}
							</ul>

							{line.length > 1 && (
								<>
									<p className={styles.hint}>
										<T>Straight-line distance</T>:{' '}
										<strong>{getRouteLength(line).toFixed(1)} km</strong>
									</p>
									<div className={styles.links}>
										{directionUrls.map((url, i) => (
											<a
												key={url}
												href={url}
												target="_blank"
												rel="noopener noreferrer"
											>
												<T>Open in Google Maps</T>
												{directionUrls.length > 1 &&
													` (${i + 1}/${directionUrls.length})`}
											</a>
										))}
									</div>
								</>
							)}
						</section>
					</div>
				</div>
			)}

			{unlocated.length > 0 && (
				<section>
					<h2>
						<T>Apiaries without location</T>
					</h2>
					<ul className={styles.unlocated}>
						{unlocated.map(({ id, name }) => (
							<li key={id}>
								<Link to={`/apiaries/edit/${id}/position`}>{name}</Link>
							</li>
						))}
					</ul>
				</section>
			)}
		</main>
	)
}

import React, { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import proj4 from 'proj4'

import { getApiary, updateApiary } from '@/models/apiary'
import { gql, useMutation, useQuery, useUploadMutation } from '@/api'
import { useConfirm } from '@/hooks/useConfirm'
import VisualForm from '@/shared/visualForm'
import Loader from '@/shared/loader'
import ErrorMsg from '@/shared/messageError'
import MessageSuccess from '@/shared/messageSuccess'
import Button from '@/shared/button'
import Map from '@/shared/map'
import Weather from '@/shared/weather'
import MessageNotFound from '@/shared/messageNotFound'
import DeleteIcon from '@/icons/deleteIcon'
import UploadIcon from '@/icons/uploadIcon'
import T from '@/shared/translate'
import { Tab, TabBar } from '@/shared/tab'
import LocationMarker from '@/icons/locationMarker'
import BillingUpgradeNotice from '@/shared/billingUpgradeNotice'
import { isBillingTierLessThan } from '@/shared/billingTier'

import HivePlacement from './hivePlacement'
import PollinationTab from './pollinationTab'
import { updateFile } from '@/models/files'
import { getUser } from '@/models/user'
import DragAndDrop from '../hiveEdit/frame/uploadFile/dragDrop'
import styles from './style.module.less'
import { addHiveLog, hiveLogActions } from '@/models/hiveLog'
import {
	apiaryTypes,
	normalizeApiaryType,
	type ApiaryType,
} from '@/models/apiary'

// coordinate conversion for PRIA
proj4.defs('EPSG:4326', '+proj=longlat +datum=WGS84 +no_defs')
proj4.defs(
	'EPSG:3301',
	'+proj=lcc +lat_1=59.33333333333334 +lat_2=58 +lat_0=57.51755393055556 +lon_0=24 +x_0=500000 +y_0=6375000 +ellps=GRS80 +units=m +no_defs'
)

function wgs84ToLest97(lat, lon) {
	// Transform the WGS 84 coordinates to L-EST97
	return proj4('EPSG:4326', 'EPSG:3301', [lon, lat])
}

export function isEstonia(lat, lng) {
	lng = parseFloat(lng)
	lat = parseFloat(lat)

	let matchesLng = lng >= 21.8 && lng <= 28.2
	let matchesLat = lat >= 57.5 && lat <= 59.5

	return matchesLng && matchesLat
}

const TAB_MAPPING = {
	placement: 2,
	position: 0,
	satellite: 1,
	moisture: 3,
	flowering: 4,
	weather: 5,
}

const REVERSE_TAB_MAPPING = {
	2: 'placement',
	0: 'position',
	1: 'satellite',
	3: 'moisture',
	4: 'flowering',
	5: 'weather',
}

export default function ApiaryEditForm() {
	const { confirm, ConfirmDialog } = useConfirm()
	let navigate = useNavigate()
	let { id, tab, hiveId } = useParams()
	let [locateRequest, setLocateRequest] = useState(0)
	// True once the user picks a location here; until then stored coordinates win
	const locationChanged = useRef(false)
	let [name, setName] = useState('')
	let [type, setType] = useState<ApiaryType>(apiaryTypes.STATIC)
	let [lat, setLat] = useState(0)
	let [lng, setLng] = useState(0)
	let [photoUrl, setPhotoUrl] = useState<string | null>(null)
	let [photoFileId, setPhotoFileId] = useState<number | null>(null)
	let [uploadingPhoto, setUploadingPhoto] = useState(false)
	let [deletingPhoto, setDeletingPhoto] = useState(false)
	let [photoUploadError, setPhotoUploadError] = useState<Error | null>(null)

	const initialTab =
		tab && TAB_MAPPING[tab] !== undefined ? TAB_MAPPING[tab] : 2
	let [mapTab, setMapTab] = useState(initialTab)

	const changeTab = (tabIndex: number) => {
		setMapTab(tabIndex)
		const tabSlug = REVERSE_TAB_MAPPING[tabIndex]
		const hiveIdPart = hiveId ? `/${hiveId}` : ''
		navigate(`/apiaries/edit/${id}/${tabSlug}${hiveIdPart}`, { replace: true })
	}

	const onHiveSelect = (selectedHiveId: string | null) => {
		const tabSlug = REVERSE_TAB_MAPPING[mapTab] || 'placement'
		if (selectedHiveId) {
			navigate(`/apiaries/edit/${id}/${tabSlug}/${selectedHiveId}`, {
				replace: true,
			})
		} else {
			navigate(`/apiaries/edit/${id}/${tabSlug}`, { replace: true })
		}
	}

	let apiary = useLiveQuery(() => getApiary(+id), [id])
	const user = useLiveQuery(() => getUser(), [], null)
	const isHivePlacementLocked = isBillingTierLessThan(
		user?.billingPlan,
		'hobbyist'
	)

	let {
		loading: loadingGet,
		error: errorGet,
		data: apiaryGet,
	} = useQuery(
		gql`
			query apiary($id: ID!) {
				apiary(id: $id) {
					id
					name
					type
					lat
					lng
					hives {
						id
						hiveNumber
						boxCount
						family {
							name
						}
					}
				}
			}
		`,
		{ variables: { id } }
	)

	if (!apiary) {
		if (loadingGet) {
			return <Loader />
		} else {
			return (
				<MessageNotFound msg={<T>Apiary not found</T>}>
					<div>
						<T ctx="this is a not-found error message">
							Apiary was either deleted, never existed or we have a navigation
							or backend error. You can create new apiary from apiary list view
						</T>
					</div>
				</MessageNotFound>
			)
		}
	}

	let [deactivateApiary] = useMutation(gql`
		mutation deactivateApiary($id: ID!) {
			deactivateApiary(id: $id)
		}
	`)
	let [updateApiaryNetwork, { error, data }] = useMutation(gql`
		mutation updateApiary($id: ID!, $apiary: ApiaryInput!) {
			updateApiary(id: $id, apiary: $apiary) {
				id
				type
			}
		}
	`)
	const [uploadFileMutation] = useUploadMutation(gql`
		mutation uploadFrameSide($file: Upload!) {
			uploadFrameSide(file: $file) {
				id
				url
				resizes {
					id
					url
					max_dimension_px
				}
			}
		}
	`)

	useEffect(() => {
		if (!apiary) return

		setName(apiary.name || '')
		setType(normalizeApiaryType(apiary.type))
		locationChanged.current = false
		setLat(0)
		setLng(0)
		setPhotoUrl(apiary.photoUrl || null)
		setPhotoFileId(apiary.photoFileId || null)
	}, [apiary?.id])

	// The apiary list caches apiaries without coordinates, so they can arrive
	// from the network after the form is already open.
	useEffect(() => {
		if (!apiary || locationChanged.current) return
		if (apiary.lat && !isNaN(+apiary.lat)) setLat(+apiary.lat)
		if (apiary.lng && !isNaN(+apiary.lng)) setLng(+apiary.lng)
	}, [apiary?.id, apiary?.lat, apiary?.lng])

	function getLocation() {
		return locationChanged.current
			? { lat: `${lat}`, lng: `${lng}` }
			: { lat: apiary?.lat, lng: apiary?.lng }
	}

	const isMobileApiary = normalizeApiaryType(type) === apiaryTypes.MOBILE

	useEffect(() => {
		if (isMobileApiary && mapTab === 2) {
			changeTab(0)
		}
	}, [isMobileApiary, mapTab])

	const [saving, setSaving] = useState(false)

	async function onDeleteApiary() {
		const confirmed = await confirm(
			'Are you sure you want to delete this apiary?',
			{ confirmText: 'Delete', isDangerous: true }
		)

		if (confirmed) {
			setSaving(true)
			await deactivateApiary({
				id,
			})

			setSaving(false)
			navigate(`/apiaries`, { replace: true })
		}
	}

	async function onSubmit(e) {
		e.preventDefault()

		if (!id) return

		setSaving(true)
		try {
			const prevLat = apiary?.lat
			const prevLng = apiary?.lng
			const { lat: nextLat, lng: nextLng } = getLocation()
			const didMove = prevLat !== nextLat || prevLng !== nextLng

			await updateApiaryNetwork({
				id,
				apiary: {
					name,
					type,
					// Omitted coordinates are left unchanged by the backend
					...(locationChanged.current ? { lat: nextLat, lng: nextLng } : {}),
				},
			})

			await updateApiary({
				id: +id,
				name,
				type,
				lat: nextLat,
				lng: nextLng,
				photoUrl: photoUrl || undefined,
				photoFileId: photoFileId || undefined,
			})

			if (didMove && apiaryGet?.apiary?.hives?.length) {
				const movedHives = apiaryGet.apiary.hives as Array<{
					id: string | number
				}>
				await Promise.all(
					movedHives.map((hive) =>
						addHiveLog({
							hiveId: +hive.id,
							action: hiveLogActions.LOCATION_MOVE,
							title: 'Apiary location moved',
							details: `Location changed from (${prevLat}, ${prevLng}) to (${nextLat}, ${nextLng}).`,
							dedupeKey: `location:${id}:${nextLat}:${nextLng}:hive:${hive.id}`,
						})
					)
				)
			}

			navigate(`/apiaries/${id}`, { replace: true })
		} finally {
			setSaving(false)
		}
	}

	async function processPhotoUpload(file: File) {
		setPhotoUploadError(null)

		if (!file.type.startsWith('image/')) {
			setPhotoUploadError(
				new Error('Unsupported file type. Please upload an image.')
			)
			return
		}

		setUploadingPhoto(true)
		try {
			const uploadFile = uploadFileMutation as (payload: any) => Promise<any>
			const result = await uploadFile({ file })
			const uploadData = result?.data?.uploadFrameSide
			if (!uploadData?.url || !uploadData?.id) {
				throw new Error('Failed to upload image')
			}

			setPhotoUrl(uploadData.url)
			setPhotoFileId(+uploadData.id)

			await updateFile({
				id: +uploadData.id,
				url: uploadData.url,
				resizes: uploadData.resizes || [],
			})

			await updateApiary({
				id: +id,
				name,
				type,
				...getLocation(),
				photoUrl: uploadData.url,
				photoFileId: +uploadData.id,
			})
		} catch (uploadError) {
			setPhotoUploadError(
				uploadError instanceof Error
					? uploadError
					: new Error('Failed to upload image')
			)
		} finally {
			setUploadingPhoto(false)
		}
	}

	async function onDeletePhoto() {
		if (!photoUrl && !photoFileId) {
			return
		}

		const confirmed = await confirm(
			'Are you sure you want to delete this apiary photo?',
			{ confirmText: 'Delete photo', isDangerous: true }
		)

		if (!confirmed) {
			return
		}

		setPhotoUploadError(null)
		setDeletingPhoto(true)
		try {
			setPhotoUrl(null)
			setPhotoFileId(null)
			await updateApiary({
				id: +id,
				name,
				type,
				...getLocation(),
				photoUrl: undefined,
				photoFileId: undefined,
			})
		} catch (deleteError) {
			setPhotoUploadError(
				deleteError instanceof Error
					? deleteError
					: new Error('Failed to delete image')
			)
		} finally {
			setDeletingPhoto(false)
		}
	}

	async function onPhotoUpload(event: React.ChangeEvent<HTMLInputElement>) {
		const target = event.target as HTMLInputElement
		const file = target.files?.[0]
		if (file) {
			await processPhotoUpload(file)
		}
		target.value = ''
	}

	async function onPhotoDrop(files: FileList) {
		if (!files?.length) return
		await processPhotoUpload(files[0])
	}

	function onNameChange(e) {
		setName(e.target.value)
	}

	let estonia_plane_map = null

	// conditionally show Estonia
	if (isEstonia(lat, lng)) {
		let [y, x] = wgs84ToLest97(lat, lng)
		estonia_plane_map = (
			<Button href={`https://kls.pria.ee/kaart/#map=12/${x}/${y}`}>
				Estonia PRIA map
			</Button>
		)
	}

	let satellite_map = (
		<iframe
			style="width:100%;height:400px; border:0;"
			src={`https://apps.sentinel-hub.com/eo-browser/?zoom=15&lat=${lat}&lng=${lng}&themeId=DEFAULT-THEME&visualizationUrl=https%3A%2F%2Fservices.sentinel-hub.com%2Fogc%2Fwms%2Fbd86bcc0-f318-402b-a145-015f85b9427e&datasetId=S2L2A&fromTime=2023-09-14T00%3A00%3A00.000Z&toTime=2023-09-14T23%3A59%3A59.999Z&layerId=2_TONEMAPPED_NATURAL_COLOR&demSource3D=%22MAPZEN%22`}
		></iframe>
	)
	let moisture_map = (
		<iframe
			style="width:100%;height:400px; border:0;"
			src={`https://dataspace.copernicus.eu/browser/?zoom=15&lat=${lat}&lng=${lng}&themeId=DEFAULT-THEME&visualizationUrl=https%3A%2F%2Fsh.dataspace.copernicus.eu%2Fogc%2Fwms%2Fa91f72b5-f393-4320-bc0f-990129bd9e63&datasetId=S2_L2A_CDAS&fromTime=2023-10-01T00%3A00%3A00.000Z&toTime=2023-10-01T23%3A59%3A59.999Z&layerId=5-MOISTURE-INDEX1&demSource3D=%22MAPZEN%22&cloudCoverage=30`}
		></iframe>
	)

	return (
		<div>
			{data && <MessageSuccess title={<T>Apiary saved</T>} />}
			<ErrorMsg error={error || errorGet} />

			<div style="padding:20px;">
				<VisualForm onSubmit={onSubmit.bind(this)}>
					<div>
						<label htmlFor="name" style="width:120px;">
							<T ns="apiary">Name</T>
						</label>
						<div>
							<input
								name="name"
								id="name"
								style={{ width: '100%' }}
								autoFocus
								onInput={onNameChange}
								value={name}
							/>
						</div>
					</div>
					<div>
						<label htmlFor="type" style="width:120px;">
							<T>Type</T>
						</label>
						<div>
							<select
								name="type"
								id="type"
								style={{ width: '100%' }}
								value={type}
								onChange={(e: any) => setType(e.target.value as ApiaryType)}
							>
								<option value={apiaryTypes.STATIC}>
									<T>Static apiary</T>
								</option>
								<option value={apiaryTypes.MOBILE}>
									<T>Mobile apiary</T>
								</option>
							</select>
						</div>
					</div>

					<div>
						<div></div>
						<div style={'display:flex; flex-direction: row-reverse;'}>
							<Button
								color="red"
								loading={saving}
								onClick={async () => await onDeleteApiary()}
							>
								<DeleteIcon />
								<span>
									<T>Delete</T>
								</span>
							</Button>
							<Button type="submit" loading={saving} color="green">
								<T>Save</T>
							</Button>
						</div>
					</div>
				</VisualForm>

				<div
					style={{
						marginTop: 16,
						border: '1px solid var(--border-subtle, #e5e5e5)',
						borderRadius: 12,
						padding: 12,
					}}
				>
					<div style={{ fontWeight: 600, marginBottom: 8 }}>
						<T>Apiary photo</T>
					</div>
					{photoUrl && (
						<div style={{ position: 'relative', marginBottom: 8 }}>
							<img
								src={photoUrl}
								alt={name || 'Apiary photo'}
								style={{
									width: '100%',
									maxHeight: 260,
									objectFit: 'cover',
									borderRadius: 10,
								}}
							/>
							<Button
								color="red"
								onClick={onDeletePhoto}
								loading={deletingPhoto}
								style={{ position: 'absolute', top: 8, right: 8, zIndex: 1 }}
							>
								<DeleteIcon />
								<span>
									<T>Delete photo</T>
								</span>
							</Button>
						</div>
					)}
					<DragAndDrop handleDrop={onPhotoDrop}>
						<div
							className={`${styles.dropArea} ${photoUrl ? styles.dropAreaCompact : ''}`}
						>
							<input
								type="file"
								className={styles.inputfile}
								id="apiary-photo-file"
								accept="image/*"
								onChange={onPhotoUpload}
								disabled={uploadingPhoto || deletingPhoto}
							/>
							<label
								htmlFor="apiary-photo-file"
								className={styles.fileUploadLabel}
							>
								<UploadIcon />
								{photoUrl ? (
									<T>Replace apiary photo</T>
								) : (
									<T>Upload apiary photo</T>
								)}
							</label>
							<div className={styles.uploadHint}>
								<T>Drag and drop an image here or click to select</T>
							</div>
						</div>
					</DragAndDrop>
					{uploadingPhoto && (
						<div style={{ marginTop: 8 }}>
							<T>Uploading photo...</T>
						</div>
					)}
					{deletingPhoto && (
						<div style={{ marginTop: 8 }}>
							<T>Deleting photo...</T>
						</div>
					)}
					{photoUploadError && <ErrorMsg error={photoUploadError} />}
				</div>
			</div>
			<TabBar>
				{!isMobileApiary && (
					<Tab isSelected={mapTab == 2} onClick={() => changeTab(2)}>
						<T>Hive Placement</T>
					</Tab>
				)}
				<Tab isSelected={mapTab == 0} onClick={() => changeTab(0)}>
					<T>Geo Position</T>
				</Tab>
				<Tab isSelected={mapTab == 5} onClick={() => changeTab(5)}>
					<T>Weather</T>
				</Tab>
				<Tab isSelected={mapTab == 1} onClick={() => changeTab(1)}>
					<T>Satellite</T>
				</Tab>
				<Tab isSelected={mapTab == 3} onClick={() => changeTab(3)}>
					<T>Moisture</T>
				</Tab>
				<Tab isSelected={mapTab == 4} onClick={() => changeTab(4)}>
					<T>Flowering</T>
				</Tab>
			</TabBar>
			<div>
				{mapTab == 0 && (
					<>
						<div style={'padding: 20px; display:flex; gap: 10px;'}>
							<Button
								onClick={() => {
									setLocateRequest((count) => count + 1)
								}}
							>
								<LocationMarker />
								<span>
									<T>Locate me</T>
								</span>
							</Button>
							{estonia_plane_map}
						</div>
						<Map
							lat={lat}
							lng={lng}
							locateRequest={locateRequest}
							onMarkerSet={(coords) => {
								locationChanged.current = true
								setLat(coords.lat)
								setLng(coords.lng)
							}}
						/>
					</>
				)}

				{mapTab == 1 && satellite_map}
				{mapTab == 2 && !isMobileApiary && apiaryGet?.apiary?.hives && (
					<div
						className={`${styles.previewContainer} ${isHivePlacementLocked ? styles.previewLocked : ''}`}
					>
						<HivePlacement
							apiaryId={id}
							hives={apiaryGet.apiary.hives}
							selectedHiveId={hiveId || null}
							onHiveSelect={onHiveSelect}
							interactionLocked={isHivePlacementLocked}
						/>
						{isHivePlacementLocked && <div className={styles.previewOverlay} />}
						{isHivePlacementLocked && (
							<div className={styles.previewOverlayNotice}>
								<BillingUpgradeNotice
									compact
									title={
										<T>Hive Placement requires Hobbyist plan or higher.</T>
									}
								/>
							</div>
						)}
					</div>
				)}
				{mapTab == 3 && moisture_map}
				{mapTab == 4 && <PollinationTab lat={lat} lng={lng} />}
				{mapTab == 5 && (
					<div style={{ paddingTop: 20 }}>
						{lat && lng ? (
							<Weather lat={lat} lng={lng} />
						) : (
							<div style={{ padding: '0 20px 20px' }}>
								<T>Set the apiary location to see the weather</T>
							</div>
						)}
					</div>
				)}
			</div>
			{ConfirmDialog}
		</div>
	)
}

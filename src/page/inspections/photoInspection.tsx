import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useQuery } from '@/api'
import UploadIcon from '@/icons/uploadIcon'
import { isEditable } from '@/models/hive'
import { toDateInputValue } from '@/page/hiveEdit/hiveTopInfo/inspectionDates'
import Button from '@/shared/button'
import Input from '@/shared/input'
import Loader from '@/shared/loader'
import ErrorMsg from '@/shared/messageError'
import T from '@/shared/translate'

import HivePhotoSlots from './HivePhotoSlots'
import {
	addHiveToOpenInspection,
	getOpenInspection,
	OpenInspectionHive,
	setOpenInspectionDate,
} from './openInspection'
import { APIARIES_QUERY } from './queries'
import {
	FrameSlot,
	placePhotos,
	Placements,
	sortFilesByCaptureTime,
} from './slots'
import styles from './styles.module.less'
import { useFramePhotoUpload } from './useFramePhotoUpload'

const SUPPORTED_IMAGE_TYPES = [
	'image/jpeg',
	'image/png',
	'image/gif',
	'image/webp',
]
const MAX_FILE_SIZE_MB = 30

export type Photo = {
	id: string
	file: File
	previewUrl: string
	status: 'new' | 'uploading' | 'done'
	error?: string
}

let nextPhotoId = 1

export default function PhotoInspectionPage() {
	const navigate = useNavigate()
	const uploadFramePhoto = useFramePhotoUpload()
	const { data, loading, error, errorNetwork } = useQuery(APIARIES_QUERY)
	// Photos added later belong to the inspection that is already in progress
	const [date, setDate] = useState(
		() => getOpenInspection()?.date || toDateInputValue(new Date())
	)
	const [selectedHives, setSelectedHives] = useState<OpenInspectionHive[]>([])
	const [photos, setPhotos] = useState<Photo[]>([])
	const [selectedPhotoIds, setSelectedPhotoIds] = useState<string[]>([])
	const [placements, setPlacements] = useState<Placements>({})
	const [rejectedFiles, setRejectedFiles] = useState<string[]>([])
	const [uploading, setUploading] = useState(false)
	const fileInputRef = useRef<HTMLInputElement>(null)
	const lastClickedPhotoId = useRef<string | null>(null)
	const mounted = useRef(true)
	const photosRef = useRef(photos)
	photosRef.current = photos

	useEffect(() => {
		mounted.current = true
		return () => {
			mounted.current = false
			photosRef.current.forEach((photo) =>
				URL.revokeObjectURL(photo.previewUrl)
			)
		}
	}, [])

	useEffect(() => {
		if (!uploading) return
		const warn = (event: BeforeUnloadEvent) => event.preventDefault()
		window.addEventListener('beforeunload', warn)
		return () => window.removeEventListener('beforeunload', warn)
	}, [uploading])

	const photosById = useMemo(
		() => new Map(photos.map((photo) => [photo.id, photo])),
		[photos]
	)
	const placedIds = new Set(
		Object.values(placements).map((placement) => placement.photoId)
	)
	const unplaced = photos.filter((photo) => !placedIds.has(photo.id))
	const pendingCount = photos.filter(
		(photo) => placedIds.has(photo.id) && photo.status !== 'done'
	).length
	const doneCount = photos.filter((photo) => photo.status === 'done').length
	const failedCount = photos.filter((photo) => photo.error).length

	function updatePhoto(id: string, changes: Partial<Photo>) {
		setPhotos((prev) =>
			prev.map((photo) => (photo.id === id ? { ...photo, ...changes } : photo))
		)
	}

	const today = toDateInputValue(new Date())
	// yyyy-mm-dd strings compare chronologically. Typed dates can exceed `max`.
	const isDateValid = (value: string) => value !== '' && value <= today

	function changeDate(value: string) {
		setDate(value)
		if (isDateValid(value)) setOpenInspectionDate(value)
	}

	function toggleHive(hive: OpenInspectionHive) {
		const isSelected = selectedHives.some((item) => item.hiveId === hive.hiveId)
		if (!isSelected) {
			setSelectedHives([...selectedHives, hive])
			return
		}
		setSelectedHives(
			selectedHives.filter((item) => item.hiveId !== hive.hiveId)
		)
		setPlacements((prev) =>
			Object.fromEntries(
				Object.entries(prev).filter(
					([, placement]) => placement.hiveId !== hive.hiveId
				)
			)
		)
	}

	function addFiles(files: FileList | null | undefined) {
		const all = Array.from(files || [])
		const accepted = all.filter(
			(file) =>
				SUPPORTED_IMAGE_TYPES.includes(file.type) &&
				file.size <= MAX_FILE_SIZE_MB * 1024 * 1024
		)
		setRejectedFiles(
			all.filter((file) => !accepted.includes(file)).map((file) => file.name)
		)
		const added = sortFilesByCaptureTime(accepted).map((file): Photo => ({
			id: String(nextPhotoId++),
			file,
			previewUrl: URL.createObjectURL(file),
			status: 'new',
		}))
		setPhotos((prev) => [...prev, ...added])
	}

	function onPhotoClick(id: string, withRange: boolean) {
		const ids = unplaced.map((photo) => photo.id)
		const from = lastClickedPhotoId.current
			? ids.indexOf(lastClickedPhotoId.current)
			: -1
		const to = ids.indexOf(id)
		lastClickedPhotoId.current = id

		if (withRange && from >= 0) {
			const range = ids.slice(Math.min(from, to), Math.max(from, to) + 1)
			setSelectedPhotoIds((prev) => [...new Set([...prev, ...range])])
			return
		}
		setSelectedPhotoIds((prev) =>
			prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
		)
	}

	function removeSelected() {
		photos
			.filter((photo) => selectedPhotoIds.includes(photo.id))
			.forEach((photo) => URL.revokeObjectURL(photo.previewUrl))
		setPhotos(photos.filter((photo) => !selectedPhotoIds.includes(photo.id)))
		setSelectedPhotoIds([])
	}

	function place(
		hiveId: number,
		slots: FrameSlot[],
		startFrameSideId?: number
	) {
		// Photos go to frames in the order they were taken, not clicked.
		// Without a selection a click on a frame side takes the next photo.
		const selected = unplaced
			.map((photo) => photo.id)
			.filter((id) => selectedPhotoIds.includes(id))
		const ids = selected.length
			? selected
			: unplaced.slice(0, 1).map((photo) => photo.id)
		const next = placePhotos(placements, ids, hiveId, slots, startFrameSideId)
		const nowPlaced = new Set(Object.values(next).map((item) => item.photoId))

		setPlacements(next)
		setSelectedPhotoIds(selected.filter((id) => !nowPlaced.has(id)))
	}

	function unplace(frameSideId: number) {
		const { [frameSideId]: removed, ...rest } = placements
		setPlacements(rest)
		if (removed) updatePhoto(removed.photoId, { error: undefined })
	}

	async function upload() {
		setUploading(true)
		let hasErrors = false
		const order = new Map(photos.map((photo, index) => [photo.id, index]))
		const queue = Object.entries(placements)
			.map(([frameSideId, item]) => ({
				...item,
				frameSideId: Number(frameSideId),
			}))
			.filter((item) => photosById.get(item.photoId)?.status !== 'done')
			.sort((a, b) => order.get(a.photoId)! - order.get(b.photoId)!)

		for (const { photoId, hiveId, frameSideId } of queue) {
			// The user left the page and can no longer see the progress or errors
			if (!mounted.current) return

			const { file } = photosById.get(photoId)!
			const hive = selectedHives.find((item) => item.hiveId === hiveId)!
			updatePhoto(photoId, { status: 'uploading', error: undefined })
			try {
				await uploadFramePhoto(file, frameSideId, hiveId)
				addHiveToOpenInspection(hive, date)
				updatePhoto(photoId, { status: 'done' })
			} catch (uploadError) {
				hasErrors = true
				console.error('Failed to upload frame photo', uploadError)
				updatePhoto(photoId, {
					status: 'new',
					error:
						uploadError instanceof Error
							? uploadError.message
							: 'Upload failed',
				})
			}
		}

		if (!mounted.current) return
		setUploading(false)
		if (!hasErrors && unplaced.length === 0) navigate('/inspections')
	}

	return (
		<main className={styles.page}>
			<header className={styles.header}>
				<h1>
					<T ctx="beehive inspection created later from already taken photos">
						Inspection from photos
					</T>
				</h1>
			</header>
			<ErrorMsg error={error || errorNetwork} />

			<section className={styles.step}>
				<h2 id="inspection-date-title">
					1. <T>Inspection date</T>
				</h2>
				<div className={styles.dateField}>
					<Input
						type="date"
						aria-labelledby="inspection-date-title"
						required
						value={date}
						max={today}
						disabled={uploading}
						onInput={(event) =>
							changeDate((event.target as HTMLInputElement).value)
						}
					/>
				</div>
			</section>

			<section className={styles.step}>
				<h2>
					2. <T>Choose inspected hives</T>
				</h2>
				{loading && !data && <Loader />}
				{(data?.apiaries || []).map((apiary: any) => (
					<fieldset key={apiary.id} className={styles.apiary}>
						<legend>{apiary.name}</legend>
						{(apiary.hives || []).filter(isEditable).map((hive: any) => {
							const hiveId = Number(hive.id)
							return (
								<label key={hive.id}>
									<input
										type="checkbox"
										disabled={uploading || doneCount > 0}
										checked={selectedHives.some(
											(item) => item.hiveId === hiveId
										)}
										onChange={() =>
											toggleHive({
												apiaryId: Number(apiary.id),
												hiveId,
												hiveNumber: hive.hiveNumber,
											})
										}
									/>{' '}
									<T>Hive</T> {hive.hiveNumber || hive.id}
								</label>
							)
						})}
					</fieldset>
				))}
			</section>

			<section
				className={styles.step}
				onDragOver={(event) => event.preventDefault()}
				onDrop={(event) => {
					event.preventDefault()
					if (!uploading) addFiles(event.dataTransfer?.files)
				}}
			>
				<div className={styles.header}>
					<h2>
						3. <T>Add frame photos</T>
					</h2>
					<Button
						disabled={uploading}
						onClick={() => fileInputRef.current?.click()}
					>
						<UploadIcon />{' '}
						<span>
							<T>Choose photos</T>
						</span>
					</Button>
				</div>
				<input
					ref={fileInputRef}
					type="file"
					multiple
					hidden
					accept={SUPPORTED_IMAGE_TYPES.join(',')}
					onChange={(event) => {
						const input = event.target as HTMLInputElement
						addFiles(input.files)
						// Allows choosing the same file again
						input.value = ''
					}}
				/>
				<p className={styles.hint}>
					<T>
						Add photos of all hives at once, they are sorted by time. Select
						photos, then place them into a hive.
					</T>
				</p>
				{rejectedFiles.length > 0 && (
					<p className={styles.warning}>
						<T>
							Skipped files, only JPEG, PNG, GIF and WebP up to 30 MB are
							supported:
						</T>{' '}
						{rejectedFiles.join(', ')}
					</p>
				)}
			</section>

			<div
				className={`${styles.workspace} ${unplaced.length > 0 ? styles.hasTray : ''}`}
			>
				{unplaced.length > 0 && (
					<section className={styles.trayPanel}>
						<div className={styles.tray}>
							{unplaced.map((photo) => (
								<button
									key={photo.id}
									type="button"
									className={styles.photo}
									aria-pressed={selectedPhotoIds.includes(photo.id)}
									title={photo.file.name}
									disabled={uploading}
									onClick={(event) => onPhotoClick(photo.id, event.shiftKey)}
								>
									<img src={photo.previewUrl} alt={photo.file.name} />
								</button>
							))}
						</div>
						<div className={styles.actions}>
							<Button
								disabled={uploading}
								onClick={() =>
									setSelectedPhotoIds(unplaced.map((photo) => photo.id))
								}
							>
								<T>Select all</T>
							</Button>
							<Button
								disabled={uploading || selectedPhotoIds.length === 0}
								onClick={removeSelected}
							>
								<T>Remove selected</T>
							</Button>
						</div>
					</section>
				)}
				{selectedHives.length > 0 && (
					<section className={styles.step}>
						<h2>
							4. <T>Place photos into hives</T>
						</h2>
						{selectedHives.map(({ hiveId, hiveNumber }) => (
							<HivePhotoSlots
								key={hiveId}
								hiveId={hiveId}
								hiveNumber={hiveNumber}
								photos={photosById}
								placements={placements}
								selectedCount={selectedPhotoIds.length}
								unplacedCount={unplaced.length}
								disabled={uploading}
								onPlace={(slots, start) => place(hiveId, slots, start)}
								onRemove={unplace}
							/>
						))}
					</section>
				)}
			</div>

			<footer className={styles.footer}>
				<span aria-live="polite">
					{(uploading || doneCount > 0) && (
						<>
							<T>Uploaded</T> {doneCount} / {doneCount + pendingCount}.{' '}
						</>
					)}
					{uploading && <T>Keep this page open until the upload ends.</T>}
					{!uploading && failedCount > 0 && (
						<strong className={styles.warning}>
							<T>Some photos were not uploaded, try again.</T>
						</strong>
					)}
					{!uploading && unplaced.length > 0 && (
						<>
							<T>Photos not placed yet:</T> {unplaced.length}
						</>
					)}
				</span>
				{doneCount > 0 && !uploading && (
					<Button onClick={() => navigate('/inspections')}>
						<T>Finish</T>
					</Button>
				)}
				<Button
					color="green"
					loading={uploading}
					disabled={pendingCount === 0 || !isDateValid(date)}
					onClick={upload}
				>
					<T>Upload photos</T> ({pendingCount})
				</Button>
			</footer>
		</main>
	)
}

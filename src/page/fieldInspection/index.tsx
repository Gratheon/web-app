import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { useQuery } from '@/api'
import { useConfirm } from '@/hooks/useConfirm'
import useNetworkStatus from '@/hooks/useNetworkStatus'
import {
	addAudio,
	discardFieldInspection,
	FieldInspection,
	FieldMedia,
	FieldStep,
	getFieldInspection,
	hasNotes,
	isMediaPending,
	listMedia,
	retryFailed,
	startFieldInspection,
	updateFieldInspection,
} from '@/models/fieldInspection'
import { getFrameSideFile } from '@/models/frameSideFile'
import { getHive, isEditable } from '@/models/hive'
import { completeHiveInspection } from '@/page/hiveEdit/hiveTopInfo/completeHiveInspection'
import { getSuggestedInspectionDate } from '@/page/hiveEdit/hiveTopInfo/inspectionDates'
import { fetchHiveState, HIVE_STATE_QUERY } from '@/page/inspections/queries'
import { buildSections } from '@/page/inspections/slots'
import Loader from '@/shared/loader'
import ErrorMsg from '@/shared/messageError'
import T, { useTranslation as t } from '@/shared/translate'

import Draft from './Draft'
import styles from './styles.module.less'
import { useVoiceRecorder } from './useVoiceRecorder'

export default function FieldInspectionPage() {
	const params = useParams()
	const hiveId = Number(params.hiveId)
	const apiaryId = Number(params.apiaryId)
	const navigate = useNavigate()
	const { confirm, ConfirmDialog } = useConfirm()
	const closeLabel = t('Close')
	const hive = useLiveQuery(() => getHive(hiveId), [hiveId])
	// undefined while loading, null when there is none
	const inspection = useLiveQuery(
		async () => (await getFieldInspection(hiveId)) || null,
		[hiveId]
	)
	const allMedia = useLiveQuery(
		() => listMedia(hiveId),
		[hiveId],
		[] as FieldMedia[]
	)
	const media = allMedia.filter((item) => !item.discarded)
	// A finished inspection is only shown to the user who has just finished it
	const wasOpen = useRef(false)
	const isLeaving = useRef(false)
	if (inspection && inspection.status !== 'done') wasOpen.current = true
	// Kept for a recording that ends after the page is closed
	const lastInspection = useRef<FieldInspection | null>(null)
	if (inspection) lastInspection.current = inspection
	const recorder = useVoiceRecorder(async (file) => {
		if (lastInspection.current) await addAudio(lastInspection.current, file)
	})

	const isSaved = inspection?.status === 'done' && wasOpen.current
	const isActive = inspection && inspection.status !== 'done'

	async function close() {
		await recorder.stop()
		if (
			inspection?.status === 'draft' &&
			isEmpty(inspection, await listMedia(hiveId))
		) {
			isLeaving.current = true
			await discardFieldInspection(hiveId)
		}
		navigate('/inspections')
	}

	async function discard() {
		const confirmed = await confirm(
			'Delete this inspection with its photos and notes?',
			{ confirmText: 'Delete', isDangerous: true }
		)
		if (!confirmed) return
		isLeaving.current = true
		await recorder.stop()
		await discardFieldInspection(hiveId)
		navigate('/inspections')
	}

	return (
		<main className={styles.page}>
			<header className={styles.header}>
				<button
					type="button"
					className={styles.iconButton}
					title={closeLabel}
					aria-label={closeLabel}
					onClick={close}
				>
					✕
				</button>
				<strong>
					<T>Hive</T> {hive?.hiveNumber || inspection?.hiveNumber || hiveId}
				</strong>
				{isActive && <SyncStatus media={allMedia} />}
				{isActive &&
					inspection.status === 'draft' &&
					inspection.currentStep < inspection.steps.length && (
						<button
							type="button"
							className={styles.headerButton}
							onClick={() =>
								updateFieldInspection(hiveId, {
									currentStep: inspection.steps.length,
								})
							}
						>
							<T>Finish</T>
						</button>
					)}
			</header>

			{isActive && <Problems inspection={inspection} media={allMedia} />}

			{inspection === undefined && <Loader />}
			{inspection !== undefined &&
				!isActive &&
				!isSaved &&
				!isLeaving.current && <Start hiveId={hiveId} apiaryId={apiaryId} />}
			{inspection?.status === 'draft' && (
				<Draft
					inspection={inspection}
					media={media}
					recorder={recorder}
					onDiscard={discard}
				/>
			)}
			{inspection?.status === 'finishing' && (
				<Saving
					onEdit={() => updateFieldInspection(hiveId, { status: 'draft' })}
					canEdit={!inspection.completionStarted}
					onDiscard={inspection.error ? discard : undefined}
				/>
			)}
			{isSaved && (
				<div className={styles.body}>
					<h1 className={styles.target}>
						<T>Inspection saved</T>
					</h1>
					<button
						type="button"
						className={`${styles.bigButton} ${styles.primary}`}
						onClick={() => navigate('/inspections/field')}
					>
						<T>Inspect another hive</T>
					</button>
					<button
						type="button"
						className={styles.bigButton}
						onClick={() =>
							navigate(
								`/apiaries/${apiaryId}/hives/${hiveId}/inspections/${inspection.inspectionId}`
							)
						}
					>
						<T>Open inspection</T>
					</button>
				</div>
			)}
			{ConfirmDialog}
		</main>
	)
}

function isEmpty(inspection: FieldInspection, media: FieldMedia[]) {
	return (
		!media.some((item) => !item.discarded) &&
		!Object.values(inspection.entries).some((entry) => hasNotes(entry))
	)
}

function Start({ hiveId, apiaryId }: { hiveId: number; apiaryId: number }) {
	const { data, error, errorNetwork, reexecuteQuery } = useQuery(
		HIVE_STATE_QUERY,
		{ variables: { id: hiveId } }
	)
	const isOnline = useNetworkStatus()
	const [stepsWithPhotos, setStepsWithPhotos] = useState<FieldStep[] | null>(
		null
	)
	const [archiving, setArchiving] = useState(false)
	const [startError, setStartError] = useState<any>(null)
	const hive = data?.hive

	const start = (steps: FieldStep[]) =>
		startFieldInspection({
			hiveId,
			apiaryId,
			hiveNumber: hive.hiveNumber,
			steps,
		}).catch(setStartError)

	useEffect(() => {
		if (!hive || !isEditable(hive)) return
		let cancelled = false
		buildSteps(hive)
			.then((steps) => {
				if (cancelled) return
				// Old photos need a decision, otherwise start without extra taps
				if (steps.some((step) => step.existingFileId)) setStepsWithPhotos(steps)
				else start(steps)
			})
			.catch(setStartError)
		return () => {
			cancelled = true
		}
	}, [hive])

	async function archiveOldPhotos() {
		setArchiving(true)
		setStartError(null)
		try {
			// The snapshot is made from the local cache, so bring it up to date first
			await fetchHiveState(hiveId)
			const frameSideIds = stepsWithPhotos!.map((step) => step.frameSideId)
			await completeHiveInspection(
				hiveId,
				await getSuggestedInspectionDate(frameSideIds)
			)
			setStepsWithPhotos(null)
			reexecuteQuery({ requestPolicy: 'network-only' })
		} catch (archiveError) {
			setStartError(archiveError)
		} finally {
			setArchiving(false)
		}
	}

	const failure = startError || error || (!hive && errorNetwork)

	return (
		<div className={styles.body}>
			<ErrorMsg error={failure} />
			{hive && !isEditable(hive) && (
				<p>
					<T>This hive is not active and cannot be inspected.</T>
				</p>
			)}
			{data && !hive && (
				<p>
					<T>
						This hive is not available offline. Open the list of hives for a
						field inspection once with a connection.
					</T>
				</p>
			)}
			{stepsWithPhotos ? (
				<>
					<h1 className={styles.target}>
						<T>This hive already has frame photos</T>
					</h1>
					<p>
						<T>
							Save them as an earlier inspection to start with empty frames, or
							continue and add what is missing.
						</T>
					</p>
					<button
						type="button"
						className={`${styles.bigButton} ${styles.primary}`}
						disabled={archiving || !isOnline}
						onClick={archiveOldPhotos}
					>
						<T>Save as earlier inspection</T>
					</button>
					<button
						type="button"
						className={styles.bigButton}
						disabled={archiving}
						onClick={() => start(stepsWithPhotos)}
					>
						<T>Continue with these photos</T>
					</button>
				</>
			) : (
				!failure && !data && <Loader />
			)}
		</div>
	)
}

async function buildSteps(hive: any): Promise<FieldStep[]> {
	const fileIds = new Map<number, number>(
		(hive.files || []).map((item: any) => [
			Number(item.frameSideId),
			Number(item.file?.id),
		])
	)
	const steps: FieldStep[] = []
	for (const section of buildSections(hive)) {
		for (const { position, slots } of section.frames) {
			for (const { frameSideId, side } of slots) {
				// Offline, the hive is read from the cache without its files
				const existingFileId = hive.files
					? fileIds.get(frameSideId)
					: Number((await getFrameSideFile({ frameSideId }))?.fileId)
				steps.push({
					frameSideId,
					side,
					section: section.number,
					frame: position,
					existingFileId: existingFileId || undefined,
				})
			}
		}
	}
	return steps
}

function SyncStatus({ media }: { media: FieldMedia[] }) {
	const isOnline = useNetworkStatus()
	const pending = media.filter(isMediaPending).length

	return (
		<span className={styles.sync} role="status">
			{pending > 0 ? (
				<>
					{isOnline ? <T>Uploading</T> : <T>Saved on this device</T>}: {pending}
				</>
			) : (
				media.length > 0 && <T>Uploaded</T>
			)}
		</span>
	)
}

function Problems({
	inspection,
	media,
}: {
	inspection: FieldInspection
	media: FieldMedia[]
}) {
	const failed = media.filter((item) => item.error)
	const message = inspection.error || failed[0]?.error
	if (!message) return null

	return (
		<div className={styles.problem} role="alert">
			<span>
				<T>Not everything was uploaded, it is still saved on this device.</T>{' '}
				<small>{message}</small>
			</span>
			<button
				type="button"
				className={styles.headerButton}
				onClick={() => retryFailed(inspection.hiveId)}
			>
				<T>Try again</T>
			</button>
		</div>
	)
}

function Saving({
	canEdit,
	onEdit,
	onDiscard,
}: {
	canEdit: boolean
	onEdit: () => void
	/** Set when saving failed, so that the user is not stuck with it */
	onDiscard?: () => void
}) {
	const isOnline = useNetworkStatus()

	return (
		<div className={styles.body}>
			<h1 className={styles.target}>
				{isOnline ? <T>Saving inspection</T> : <T>Waiting for connection</T>}
			</h1>
			{isOnline && !onDiscard && <Loader />}
			<p>
				<T>
					Everything is saved on this device. You can leave this page: the
					inspection is completed when the app is open and connected.
				</T>
			</p>
			{canEdit && (
				<button type="button" className={styles.bigButton} onClick={onEdit}>
					<T>Back to editing</T>
				</button>
			)}
			{onDiscard && (
				<button type="button" className={styles.linkButton} onClick={onDiscard}>
					<T>Delete this inspection</T>
				</button>
			)}
		</div>
	)
}

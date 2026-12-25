import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useConfirm } from '@/hooks/useConfirm'
import { completeHiveInspection } from '@/page/hiveEdit/hiveTopInfo/completeHiveInspection'
import { toDateInputValue } from '@/page/hiveEdit/hiveTopInfo/inspectionDates'
import Button from '@/shared/button'
import ErrorMsg from '@/shared/messageError'
import MessageSuccess from '@/shared/messageSuccess'
import T from '@/shared/translate'

import HiveLink from './HiveLink'
import {
	getOpenInspection,
	removeHiveFromOpenInspection,
} from './openInspection'
import { fetchHiveState } from './queries'
import styles from './styles.module.less'

const POLL_INTERVAL_MS = 5000

type Progress = { photos: number; analysed: number }

function getProgress(hive: any): Progress {
	const files = hive.files || []
	return {
		photos: files.length,
		analysed: files.filter((file: any) => file.isCellsDetectionComplete).length,
	}
}

export default function OpenInspectionCard({
	hivesById,
	onCompleted,
}: {
	hivesById?: Map<string, any>
	onCompleted: () => void
}) {
	const navigate = useNavigate()
	const { confirm, ConfirmDialog } = useConfirm()
	const [inspection, setInspection] = useState(getOpenInspection)
	const [date, setDate] = useState(inspection?.date || '')
	const [progress, setProgress] = useState<Record<number, Progress>>({})
	const [completing, setCompleting] = useState(false)
	const [completed, setCompleted] = useState(false)
	const [error, setError] = useState<any>(null)

	const hives = inspection?.hives || []
	const hiveIds = hives.map((hive) => hive.hiveId).join(',')
	const isAnalysed = hives.every(({ hiveId }) => {
		const item = progress[hiveId]
		return item && item.analysed >= item.photos
	})

	useEffect(() => {
		if (!hiveIds || completing || isAnalysed) return
		let cancelled = false
		let timer: ReturnType<typeof setTimeout>

		async function poll() {
			for (const hiveId of hiveIds.split(',').map(Number)) {
				try {
					const next = getProgress(await fetchHiveState(hiveId))
					if (cancelled) return
					if (next.photos === 0) {
						// Completed from the hive page, or all photos were removed there
						removeHiveFromOpenInspection(hiveId)
						setInspection(getOpenInspection())
						return
					}
					setProgress((prev) => ({ ...prev, [hiveId]: next }))
				} catch (pollError) {
					if (cancelled) return
					console.error('Failed to load inspection progress', pollError)
				}
			}
			timer = setTimeout(poll, POLL_INTERVAL_MS)
		}

		poll()
		return () => {
			cancelled = true
			clearTimeout(timer)
		}
	}, [hiveIds, completing, isAnalysed])

	async function complete() {
		if (
			!isAnalysed &&
			!(await confirm(
				'Photo analysis is not finished. Results that arrive after completion will be lost.',
				{ confirmText: 'Complete anyway', cancelText: 'Wait' }
			))
		) {
			return
		}

		setCompleting(true)
		setError(null)
		try {
			for (const { hiveId } of hives) {
				// The snapshot is made from the local cache, so bring it up to date first
				const state = await fetchHiveState(hiveId)
				if (getProgress(state).photos > 0) {
					await completeHiveInspection(hiveId, date)
				}
				removeHiveFromOpenInspection(hiveId)
			}
			setCompleted(true)
		} catch (completeError) {
			setError(completeError)
		} finally {
			// After a failure only the hives that are not completed yet remain
			setInspection(getOpenInspection())
			setCompleting(false)
			onCompleted()
		}
	}

	if (!inspection) {
		return completed ? (
			<MessageSuccess title={<T>Inspection completed</T>} />
		) : null
	}

	return (
		<section className={styles.card}>
			<h2>
				<T>Inspection in progress</T>
			</h2>
			<p className={styles.hint}>
				<T>
					Photos are being analysed. Check the hives, then complete the
					inspection to save their state to history and free the frames for new
					photos.
				</T>
			</p>
			<ErrorMsg error={error} />
			<ul className={styles.hiveLinks}>
				{hives.map(({ apiaryId, hiveId, hiveNumber }) => (
					<li key={hiveId}>
						<HiveLink
							to={`/apiaries/${apiaryId}/hives/${hiveId}`}
							hiveId={hiveId}
							hiveNumber={hiveNumber}
							hive={hivesById?.get(String(hiveId))}
						>
							{progress[hiveId] && (
								<span className={styles.hint}>
									<T>analysed</T> {progress[hiveId].analysed} /{' '}
									{progress[hiveId].photos}
								</span>
							)}
						</HiveLink>
					</li>
				))}
			</ul>
			<div className={styles.actions}>
				<label>
					<T>Inspection date</T>{' '}
					<input
						type="date"
						value={date}
						max={toDateInputValue(new Date())}
						onInput={(event) =>
							setDate((event.target as HTMLInputElement).value)
						}
					/>
				</label>
				<Button
					disabled={completing}
					onClick={() => navigate('/inspections/new')}
				>
					<T>Add more photos</T>
				</Button>
				<Button
					color="green"
					loading={completing}
					disabled={!date}
					onClick={complete}
				>
					<T>Complete Inspection</T>
				</Button>
			</div>
			{ConfirmDialog}
		</section>
	)
}

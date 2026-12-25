import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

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

export default function OpenInspectionCard({
	hivesById,
	onCompleted,
}: {
	hivesById?: Map<string, any>
	onCompleted: () => void
}) {
	const navigate = useNavigate()
	const [inspection, setInspection] = useState(getOpenInspection)
	const [date, setDate] = useState(inspection?.date || '')
	const [completing, setCompleting] = useState(false)
	const [completed, setCompleted] = useState(false)
	const [error, setError] = useState<any>(null)

	const hives = inspection?.hives || []
	const hiveIds = hives.map((hive) => hive.hiveId).join(',')

	useEffect(() => {
		if (!hiveIds || completing) return
		let cancelled = false

		// Forget hives completed from the hive page, or whose photos were removed there
		async function forgetHivesWithoutPhotos() {
			for (const hiveId of hiveIds.split(',').map(Number)) {
				try {
					const { files } = await fetchHiveState(hiveId)
					if (cancelled) return
					if (!files?.length) {
						removeHiveFromOpenInspection(hiveId)
						setInspection(getOpenInspection())
					}
				} catch (loadError) {
					if (cancelled) return
					console.error('Failed to load inspected hive', loadError)
				}
			}
		}

		forgetHivesWithoutPhotos()
		return () => {
			cancelled = true
		}
	}, [hiveIds, completing])

	async function complete() {
		setCompleting(true)
		setError(null)
		try {
			for (const { hiveId } of hives) {
				// The snapshot is made from the local cache, so bring it up to date first
				const state = await fetchHiveState(hiveId)
				if (state.files?.length > 0) {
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
					Complete the inspection to save the state of the hives to history and
					free the frames for new photos. Photo analysis continues in the
					background, its results are added to the inspection of each hive.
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
						/>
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
		</section>
	)
}

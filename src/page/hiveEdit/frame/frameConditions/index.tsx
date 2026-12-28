import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'

import { gql, useMutation, useQuery } from '@/api'
import { getFrameSideFile } from '@/models/frameSideFile'
import Button from '@/shared/button'
import ErrorMessage from '@/shared/messageError'
import T from '@/shared/translate'

import styles from './styles.module.less'

type FrameCondition = {
	type: string
	probability: number
	detected: boolean
	dismissed: boolean
}

// Scores are not calibrated, so a percentage would look more exact than it is
const LIKELY_PROBABILITY = 0.85

const CONDITIONS = {
	waxMoth: {
		title: <T>Wax moth</T>,
		advice: (
			<T>
				Look for webbing and larvae on the comb. Wax moth usually takes over
				weak colonies and stored frames.
			</T>
		),
	},
	spottyBrood: {
		title: <T>Spotty brood pattern</T>,
		advice: (
			<T>
				May point to a failing queen or brood disease. Hatching brood looks
				similar, so check the frame again in a week.
			</T>
		),
	},
	droneBrood: {
		title: <T>Drone brood</T>,
		// Not a problem by itself
		isNeutral: true,
		advice: (
			<T>
				Normal in spring and early summer. If there is no worker brood in the
				hive, check the queen.
			</T>
		),
	},
}

const FRAME_CONDITIONS_QUERY = gql`
	query frameConditions($frameSideId: ID!) {
		frameConditions(frameSideId: $frameSideId) {
			type
			probability
			detected
			dismissed
		}
	}
`

const ANALYZE_MUTATION = gql`
	mutation analyzeFrameConditions($frameSideId: ID!) {
		analyzeFrameConditions(frameSideId: $frameSideId) {
			type
			probability
			detected
			dismissed
		}
	}
`

const DISMISS_MUTATION = gql`
	mutation dismissFrameCondition(
		$frameSideId: ID!
		$type: String!
		$dismissed: Boolean!
	) {
		dismissFrameCondition(
			frameSideId: $frameSideId
			type: $type
			dismissed: $dismissed
		) {
			type
			probability
			detected
			dismissed
		}
	}
`

export default function FrameConditions({
	frameSideId,
}: {
	frameSideId: number
}) {
	const file = useLiveQuery(
		() => getFrameSideFile({ frameSideId }),
		[frameSideId],
		null
	)
	const fileId = Number(file?.fileId)
	if (!fileId) return null

	// Remount for another photo, so that it never shows the result of the previous one
	return <PhotoConditions key={fileId} frameSideId={frameSideId} />
}

function PhotoConditions({ frameSideId }: { frameSideId: number }) {
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<any>(null)
	const [updated, setUpdated] = useState<FrameCondition[] | null>(null)
	const {
		data,
		loading,
		error: queryError,
		degradedService,
	} = useQuery(FRAME_CONDITIONS_QUERY, { variables: { frameSideId } })
	const [analyze] = useMutation(ANALYZE_MUTATION)
	const [dismiss] = useMutation(DISMISS_MUTATION)

	// The backend does not support the check yet or is unavailable.
	// Failed queries come back without an error, only marked as degraded.
	if (loading || queryError || degradedService) return null

	const conditions: FrameCondition[] | null =
		updated || data?.frameConditions || null

	async function run(request: () => Promise<any>, field: string) {
		setError(null)
		setBusy(true)
		try {
			const result = await request()
			if (result?.error) {
				setError(result.error)
				return
			}
			if (result?.data?.[field]) setUpdated(result.data[field])
		} catch (e) {
			setError(e)
		} finally {
			setBusy(false)
		}
	}

	const onCheck = () =>
		run(() => analyze({ frameSideId }), 'analyzeFrameConditions')
	const onDismiss = (type: string, dismissed: boolean) =>
		run(
			() => dismiss({ frameSideId, type, dismissed }),
			'dismissFrameCondition'
		)

	if (!conditions) {
		return (
			<div className={styles.conditions}>
				<ErrorMessage error={error} />
				<Button size="small" loading={busy} onClick={onCheck}>
					<T ctx="button that starts an AI check of a beehive frame photo">
						Check brood and pests
					</T>
				</Button>
				<span className={styles.hint}>
					<T>
						AI looks for wax moth, spotty brood and drone brood. The photo is
						sent to TypeSafe, an external service.
					</T>
				</span>
			</div>
		)
	}

	const detected = conditions.filter(
		({ type, detected }) => detected && CONDITIONS[type]
	)
	const findings = detected.filter(({ dismissed }) => !dismissed)
	const dismissed = detected.filter(({ dismissed }) => dismissed)

	if (detected.length === 0 && !updated) return null

	return (
		<div className={styles.conditions} role="status">
			<ErrorMessage error={error} />
			{findings.map(({ type, probability }) => (
				<div
					className={`${styles.finding} ${
						CONDITIONS[type].isNeutral ? styles.neutral : ''
					}`}
					key={type}
				>
					<div className={styles.findingHeader}>
						<strong>{CONDITIONS[type].title}</strong>
						<span className={styles.level}>
							{probability >= LIKELY_PROBABILITY ? (
								<T ctx="how sure AI is about a finding">Likely</T>
							) : (
								<T ctx="how sure AI is about a finding">Possible</T>
							)}
						</span>
					</div>
					<div>{CONDITIONS[type].advice}</div>
					<button
						type="button"
						className={styles.link}
						disabled={busy}
						onClick={() => onDismiss(type, true)}
					>
						<T ctx="button to mark an AI finding on a frame photo as wrong">
							Not on this frame
						</T>
					</button>
				</div>
			))}
			{dismissed.map(({ type }) => (
				<span className={styles.note} key={type}>
					<s>{CONDITIONS[type].title}</s>{' '}
					<button
						type="button"
						className={styles.link}
						disabled={busy}
						onClick={() => onDismiss(type, false)}
					>
						<T>Undo</T>
					</button>
				</span>
			))}
			<span className={styles.note}>
				{detected.length === 0 ? (
					<T>
						AI found no wax moth, spotty brood or drone brood. It can miss
						things and does not check for other diseases.
					</T>
				) : (
					<T>AI can be wrong, look at the frame before you act.</T>
				)}
			</span>
		</div>
	)
}

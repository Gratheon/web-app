import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'

import { useMutation } from '@/api'
import HoneyIcon from '@/icons/honeyIcon'
import { removeBox } from '@/models/boxes'
import { type Frame, removeFrame } from '@/models/frames'
import { getFrameSideCells } from '@/models/frameSideCells'
import Button from '@/shared/button'
import { parseHoneyKg } from '@/shared/honeyWeight'
import inputStyles from '@/shared/input/styles.module.less'
import ErrorMessage from '@/shared/messageError'
import Modal from '@/shared/modal'
import T from '@/shared/translate'

import { getHarvestScope, summarizeFrameCells } from './scope'
import styles from './styles.module.less'

const HARVEST_HONEY_MUTATION = `mutation harvestHoney($input: HarvestHoneyInput!) {
	harvestHoney(input: $input) {
		id
	}
}`

type HarvestProps = {
	apiaryId: string
	hiveId: string
	hiveType?: string | null
	box: { id: number; type: string }
	boxFrames: Frame[]
	selectedFrames: Frame[]
}

export default function Harvest(props: HarvestProps) {
	const { box, hiveType, boxFrames, selectedFrames } = props
	const [isOpen, setOpen] = useState(false)
	const scope = getHarvestScope({
		boxType: box.type,
		hiveType,
		boxFrames,
		selectedFrames,
	})
	if (!scope) return null

	return (
		<div className={styles.wrap}>
			<Button color="white" onClick={() => setOpen(true)}>
				<HoneyIcon />
				<T ctx="this is a button that takes frames full of honey out of a beehive to extract the honey">
					Harvest honey
				</T>
				<span>({scope.frames.length})</span>
			</Button>
			{isOpen && (
				<HarvestModal {...props} scope={scope} onClose={() => setOpen(false)} />
			)}
		</div>
	)
}

function HarvestModal({ apiaryId, hiveId, box, boxFrames, scope, onClose }) {
	const navigate = useNavigate()
	const [harvestHoney] = useMutation(HARVEST_HONEY_MUTATION)
	const today = format(new Date(), 'yyyy-MM-dd')
	const [harvestedOn, setHarvestedOn] = useState(today)
	const [weight, setWeight] = useState('')
	const [saving, setSaving] = useState(false)
	const [error, setError] = useState<any>(null)

	const sideIds = scope.frames
		.flatMap((frame) => [frame.leftId, frame.rightId])
		.filter(Boolean)
	const cells = useLiveQuery(
		() => Promise.all(sideIds.map((id) => getFrameSideCells(+id))),
		[sideIds.join()],
		[]
	)
	const content = summarizeFrameCells(scope.frames, box.type, cells)
	const honeyKg = parseHoneyKg(weight)

	async function onSubmit(event) {
		event.preventDefault()
		if (saving || honeyKg === undefined || !harvestedOn) return
		setSaving(true)
		setError(null)

		try {
			const result = await harvestHoney({
				input: {
					hiveId: String(hiveId),
					harvestedOn,
					honeyKg,
					...(scope.wholeSection
						? { boxIds: [String(box.id)] }
						: { frameIds: scope.frames.map((frame) => String(frame.id)) }),
				},
			})
			if (result.error) {
				setError(result.error)
				setSaving(false)
				return
			}
		} catch (e) {
			setError(e)
			setSaving(false)
			return
		}

		// The harvest is stored already, so a broken local cache must not invite a retry
		try {
			for (const frame of scope.wholeSection ? boxFrames : scope.frames) {
				await removeFrame(frame.id, box.id)
			}
			if (scope.wholeSection) await removeBox(+box.id)
		} catch (e) {
			console.error('Failed to remove harvested frames from local cache', e)
		}

		onClose()
		const hivePath = `/apiaries/${apiaryId}/hives/${hiveId}`
		navigate(scope.wholeSection ? hivePath : `${hivePath}/box/${box.id}`, {
			replace: true,
			state: {
				title: 'Honey harvested',
				message:
					'Frames are in the warehouse. You can set the honey weight in Warehouse, Honey harvests.',
			},
		})
	}

	return (
		<Modal title={<T>Harvest honey</T>} onClose={onClose}>
			<form onSubmit={onSubmit}>
				<ErrorMessage error={error} />
				<p>
					{scope.wholeSection ? (
						<T>
							The section and its frames will be removed from the hive and added
							to the warehouse.
						</T>
					) : (
						<T>
							Selected frames will be removed from the hive and added to the
							warehouse.
						</T>
					)}{' '}
					<T>Frames with honey</T>: <strong>{scope.frames.length}</strong>
				</p>
				{content.framesWithBrood > 0 && (
					<p className={styles.warning} role="alert">
						⚠ <T>Photos show brood on some of these frames</T>:{' '}
						{content.framesWithBrood}
					</p>
				)}

				<div className={inputStyles.inputGroup}>
					<label className={inputStyles.label} htmlFor="harvest-date">
						<T>Harvest date</T>
					</label>
					<input
						id="harvest-date"
						className={inputStyles.input}
						type="date"
						required
						max={today}
						value={harvestedOn}
						onInput={(e) => setHarvestedOn((e.target as any).value)}
					/>
				</div>
				<div className={inputStyles.inputGroup}>
					<label className={inputStyles.label} htmlFor="harvest-weight">
						<T>Honey weight, kg</T>
					</label>
					<input
						id="harvest-weight"
						className={inputStyles.input}
						inputMode="decimal"
						autoComplete="off"
						aria-invalid={honeyKg === undefined}
						value={weight}
						onInput={(e) => setWeight((e.target as any).value)}
					/>
					<div className={styles.hint}>
						<T>Leave empty if the honey is not extracted yet.</T>
						{content.honeyKg > 0 && (
							<>
								{' '}
								<T>Rough estimate from photos</T>: ≈ {content.honeyKg} kg (
								{content.analyzedFrames}/{scope.frames.length})
							</>
						)}
					</div>
				</div>
				<div className={styles.actions}>
					<Button color="gray" onClick={onClose}>
						<T>Cancel</T>
					</Button>
					<Button
						type="submit"
						color="green"
						loading={saving}
						disabled={honeyKg === undefined || !harvestedOn}
					>
						<T>Harvest</T>
					</Button>
				</div>
			</form>
		</Modal>
	)
}

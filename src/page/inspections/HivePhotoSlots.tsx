import { useMemo } from 'react'

import { useQuery } from '@/api'
import Button from '@/shared/button'
import Loader from '@/shared/loader'
import ErrorMsg from '@/shared/messageError'
import T, { useTranslation as t } from '@/shared/translate'

import { HIVE_STATE_QUERY } from './queries'
import { buildSections, FrameSlot, listSlots, Placements } from './slots'
import styles from './styles.module.less'
import type { Photo } from './photoInspection'

type HivePhotoSlotsProps = {
	hiveId: number
	hiveNumber?: number
	photos: Map<string, Photo>
	placements: Placements
	selectedCount: number
	unplacedCount: number
	disabled: boolean
	onPlace: (slots: FrameSlot[], startFrameSideId?: number) => void
	onRemove: (frameSideId: number) => void
}

export default function HivePhotoSlots({
	hiveId,
	hiveNumber,
	photos,
	placements,
	selectedCount,
	unplacedCount,
	disabled,
	onPlace,
	onRemove,
}: HivePhotoSlotsProps) {
	const { data, loading, error, errorNetwork } = useQuery(HIVE_STATE_QUERY, {
		variables: { id: hiveId },
	})
	const sections = useMemo(() => buildSections(data?.hive), [data])
	const slots = useMemo(() => listSlots(sections), [sections])
	const sideLabels = { left: t('left'), right: t('right') }
	const frameLabel = t('Frame')
	const hasOldPhotos = slots.some((slot) => slot.hasPhoto)

	function renderSlot(slot: FrameSlot, position: number) {
		const label = `${frameLabel} ${position}, ${sideLabels[slot.side]}`
		const placement = placements[slot.frameSideId]
		const photo = placement && photos.get(placement.photoId)

		if (slot.hasPhoto) {
			return (
				<span
					key={slot.frameSideId}
					className={`${styles.slot} ${styles.slotTaken}`}
					title={label}
				>
					✓
				</span>
			)
		}

		return (
			<button
				key={slot.frameSideId}
				type="button"
				className={`${styles.slot} ${photo?.error ? styles.slotError : ''}`}
				title={photo?.error ? `${label}: ${photo.error}` : label}
				aria-label={label}
				disabled={
					disabled || photo?.status === 'done' || (!photo && !unplacedCount)
				}
				onClick={() =>
					photo ? onRemove(slot.frameSideId) : onPlace(slots, slot.frameSideId)
				}
			>
				{photo ? <img src={photo.previewUrl} alt="" /> : '+'}
				{photo?.status === 'uploading' && (
					<span className={styles.slotStatus}>…</span>
				)}
				{photo?.status === 'done' && (
					<span className={styles.slotStatus}>✓</span>
				)}
			</button>
		)
	}

	return (
		<section className={styles.card}>
			<div className={styles.header}>
				<h3>
					<T>Hive</T> {hiveNumber || hiveId}
				</h3>
				<Button
					disabled={disabled || selectedCount === 0 || slots.length === 0}
					onClick={() => onPlace(slots)}
				>
					<T>Place selected photos</T> ({selectedCount})
				</Button>
			</div>
			<ErrorMsg error={error || errorNetwork} />
			{loading && !data && <Loader />}
			{data && slots.length === 0 && (
				<p className={styles.hint}>
					<T>This hive has no frames to attach photos to.</T>
				</p>
			)}
			{hasOldPhotos && (
				<p className={styles.warning}>
					<T>
						Frames marked with ✓ already have photos. They will be saved in the
						same inspection as the new ones. If they belong to an earlier visit,
						complete that inspection on the hive page first.
					</T>
				</p>
			)}
			{sections.map((section) => (
				<div key={section.boxId}>
					{sections.length > 1 && (
						<h4>
							<T>Section</T> {section.number}
						</h4>
					)}
					<div className={styles.frames}>
						{section.frames.map((frame) => (
							<div key={frame.frameId} className={styles.frame}>
								<span>{frame.position}</span>
								<div className={styles.frameSides}>
									{frame.slots.map((slot) => renderSlot(slot, frame.position))}
								</div>
							</div>
						))}
					</div>
				</div>
			))}
		</section>
	)
}

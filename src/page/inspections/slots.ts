import { isFrameWithSides } from '@/models/frames'

export type FrameSlot = {
	frameSideId: number
	side: 'left' | 'right'
	hasPhoto: boolean
}

export type FrameSlots = {
	frameId: number
	position: number
	slots: FrameSlot[]
}

export type SectionSlots = {
	boxId: number
	/** Counted from the bottom, like sections are stacked in the hive */
	number: number
	frames: FrameSlots[]
}

export type Placement = { hiveId: number; photoId: string }
export type Placements = Record<number, Placement>

/** Frame sides of a hive in the order they are inspected: from the top section down. */
export function buildSections(hive: any): SectionSlots[] {
	const sidesWithPhoto = new Set(
		(hive?.files || []).map((file: any) => Number(file.frameSideId))
	)

	return [...(hive?.boxes || [])]
		.sort((a, b) => a.position - b.position)
		.map((box) => ({
			boxId: Number(box.id),
			frames: [...(box.frames || [])]
				.filter((frame) => isFrameWithSides(frame.type))
				.sort((a, b) => a.position - b.position)
				.map((frame) => ({
					frameId: Number(frame.id),
					position: frame.position,
					slots: (['left', 'right'] as const)
						.map((side) => ({
							side,
							frameSideId: Number(frame[`${side}Side`]?.id),
						}))
						.filter((slot) => slot.frameSideId > 0)
						.map((slot) => ({
							...slot,
							hasPhoto: sidesWithPhoto.has(slot.frameSideId),
						})),
				}))
				.filter((frame) => frame.slots.length > 0),
		}))
		.filter((section) => section.frames.length > 0)
		.map((section, index) => ({ ...section, number: index + 1 }))
		.reverse()
}

export function listSlots(sections: SectionSlots[]): FrameSlot[] {
	return sections.flatMap((section) =>
		section.frames.flatMap((frame) => frame.slots)
	)
}

/** Puts photos into free slots in order; photos that do not fit stay unplaced. */
export function placePhotos(
	placements: Placements,
	photoIds: string[],
	hiveId: number,
	slots: FrameSlot[],
	startFrameSideId?: number
): Placements {
	const start = startFrameSideId
		? slots.findIndex((slot) => slot.frameSideId === startFrameSideId)
		: 0
	const free = slots
		.slice(Math.max(start, 0))
		.filter((slot) => !slot.hasPhoto && !placements[slot.frameSideId])
	const next = { ...placements }

	photoIds.slice(0, free.length).forEach((photoId, index) => {
		next[free[index].frameSideId] = { hiveId, photoId }
	})
	return next
}

export function sortFilesByCaptureTime(files: File[]): File[] {
	return [...files].sort(
		(a, b) =>
			a.lastModified - b.lastModified ||
			a.name.localeCompare(b.name, undefined, { numeric: true })
	)
}

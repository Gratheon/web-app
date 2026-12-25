import { boxTypes } from '@/models/boxes'
import { type Frame, frameTypes } from '@/models/frames'
import type { FrameSideCells } from '@/models/frameSideCells'

// Honey in a completely full Langstroth frame: about 6 lb in a deep and 4 lb in a medium super
const FULL_FRAME_KG = { [boxTypes.SUPER]: 1.8 }
const FULL_DEEP_FRAME_KG = 2.7

export type HarvestScope = {
	frames: Frame[]
	/** The section is taken off together with its frames */
	wholeSection: boolean
}

const isHarvestable = (frame: Frame) =>
	frame.type === frameTypes.EMPTY_COMB || frame.type === frameTypes.FOUNDATION

/** Selected frames, or the whole section when no frame is selected. */
export function getHarvestScope({
	boxType,
	hiveType,
	boxFrames,
	selectedFrames,
}: {
	boxType?: string
	hiveType?: string | null
	boxFrames: Frame[]
	selectedFrames: Frame[]
}): HarvestScope | null {
	const wholeSection = selectedFrames.length === 0
	// Sections of horizontal hives and nucs are the hive body itself
	const isRemovable =
		(hiveType || 'VERTICAL').toUpperCase() === 'VERTICAL' &&
		(boxType === boxTypes.SUPER || boxType === boxTypes.DEEP)
	if (wholeSection && !isRemovable) return null

	const frames = (wholeSection ? boxFrames : selectedFrames).filter(
		isHarvestable
	)
	return frames.length ? { frames, wholeSection } : null
}

/** What photos of the frames tell about their content. */
export function summarizeFrameCells(
	frames: Frame[],
	boxType: string,
	cells: Array<FrameSideCells | null | undefined>
) {
	const cellsBySide = new Map(
		cells.filter(Boolean).map((side) => [+side.id, side])
	)
	let honeyKg = 0
	let analyzedFrames = 0
	let framesWithBrood = 0

	for (const frame of frames) {
		const sides = [frame.leftId, frame.rightId]
			.map((id) => cellsBySide.get(+id))
			.filter(Boolean)
		if (!sides.length) continue

		analyzedFrames++
		const honeyPercent =
			sides.reduce((sum, side) => sum + (side.honeyPercent || 0), 0) /
			sides.length
		honeyKg +=
			((FULL_FRAME_KG[boxType] ?? FULL_DEEP_FRAME_KG) * honeyPercent) / 100

		const hasBrood = sides.some(
			(side) =>
				side.broodPercent ||
				side.cappedBroodPercent ||
				side.droneBroodPercent ||
				side.eggsPercent
		)
		if (hasBrood) framesWithBrood++
	}

	return {
		honeyKg: Math.round(honeyKg * 10) / 10,
		analyzedFrames,
		framesWithBrood,
	}
}

import type { Frame } from '@/models/frames'

type PositionedFrame = Pick<Frame, 'id' | 'position'>

function sortByPosition<T extends PositionedFrame>(frames: T[]): T[] {
	return [...frames].sort((a, b) => a.position - b.position)
}

// Frames between anchor and focus (inclusive), in box order.
// Without a valid focus only the anchor itself is selected.
export function getFrameRange<T extends PositionedFrame>(
	frames: T[],
	anchorId: number | null,
	focusId: number | null
): T[] {
	const sorted = sortByPosition(frames)
	const anchorIndex = sorted.findIndex((frame) => +frame.id === anchorId)
	if (anchorIndex < 0) return []

	const focusIndex = sorted.findIndex((frame) => +frame.id === focusId)
	if (focusIndex < 0) return [sorted[anchorIndex]]

	return sorted.slice(
		Math.min(anchorIndex, focusIndex),
		Math.max(anchorIndex, focusIndex) + 1
	)
}

// Moves the free end of the selection by one frame, stopping at box edges.
export function getShiftedFocusId(
	frames: PositionedFrame[],
	currentId: number,
	step: 1 | -1
): number {
	const sorted = sortByPosition(frames)
	const currentIndex = sorted.findIndex((frame) => +frame.id === currentId)
	if (currentIndex < 0) return currentId

	return +(sorted[currentIndex + step] ?? sorted[currentIndex]).id
}

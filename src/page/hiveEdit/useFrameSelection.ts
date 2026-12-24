import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'

import { Frame, getFrames } from '@/models/frames'

import { getFrameRange, getShiftedFocusId } from './frameSelection'

// The URL frame is the fixed end (anchor) of the selection, so extending it never
// navigates away. Only the other end (focus) is kept in state.
export function useFrameSelection(boxId?: string, frameId?: string) {
	const anchorId = frameId ? +frameId : null
	const [focus, setFocus] = useState<{
		anchorId: number
		focusId: number
	} | null>(null)

	const frames = useLiveQuery(
		async (): Promise<Frame[]> =>
			boxId ? (await getFrames({ boxId: +boxId })) || [] : [],
		[boxId || ''],
		[] as Frame[]
	)

	// Drop the range once the user navigates, so returning to a frame does not restore it
	useEffect(() => setFocus(null), [boxId, frameId])

	const focusId = focus && focus.anchorId === anchorId ? focus.focusId : null

	return {
		boxFrames: frames,
		selectedFrames: getFrameRange(frames, anchorId, focusId),

		// Returns false when there is nothing to extend, so the click acts as a normal one
		selectRangeTo(targetId: number): boolean {
			const isInBox = (id: number | null) =>
				frames.some((frame) => +frame.id === id)
			if (anchorId === null || !isInBox(anchorId) || !isInBox(targetId)) {
				return false
			}
			setFocus({ anchorId, focusId: targetId })
			return true
		},

		shiftFocus(step: 1 | -1) {
			if (anchorId === null) return
			setFocus((current) => ({
				anchorId,
				focusId: getShiftedFocusId(
					frames,
					current?.anchorId === anchorId ? current.focusId : anchorId,
					step
				),
			}))
		},

		clearRange() {
			setFocus(null)
		},
	}
}

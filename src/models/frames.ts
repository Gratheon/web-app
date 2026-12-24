import { db, upsertEntityWithNumericID } from './db'
import { getBoxes } from './boxes.ts'
import { FrameSide, collectFrameSideIDsFromFrames } from './frameSide.ts'

export type FrameType =
	| 'VOID'
	| 'FOUNDATION'
	| 'EMPTY_COMB'
	| 'PARTITION'
	| 'FEEDER'

export type Frame = {
	__typename?: 'Frame'
	id: number
	position: number
	type: FrameType
	leftSide?: FrameSide
	rightSide?: FrameSide

	boxId?: number
	leftId: number
	rightId: number
}

export const frameTypes = {
	VOID: 'VOID',
	FOUNDATION: 'FOUNDATION',
	EMPTY_COMB: 'EMPTY_COMB',
	FEEDER: 'FEEDER',
	PARTITION: 'PARTITION',
}

export async function getFrame(id: number): Promise<Frame> {
	if (!id) {
		return null
	}

	try {
		return await db['frame'].get({ id })
	} catch (e) {
		console.error(e, { id })
	}
}

export async function getFramesByHive(hiveId: number): Promise<Frame[]> {
	let boxes = await getBoxes({ hiveId: hiveId })

	let frames: Frame[] = []

	for await (const box of boxes) {
		let tmpResult = await getFrames({ boxId: +box.id })
		frames.push(...tmpResult)
	}

	return frames
}

export async function getFrames(where = {}): Promise<Frame[] | null> {
	if (!where) return []
	try {
		return await db['frame'].where(where).sortBy('position')
	} catch (e) {
		console.error(e)
		return null
	}
}

export async function countBoxFrames(boxId): Promise<number> {
	try {
		return await db['frame'].where({ boxId }).count()
	} catch (e) {
		console.error(e)
		throw e
	}
}

export async function getFirstEmptyFramePosition(
	boxId: number
): Promise<number> {
	try {
		const frames = (await getFrames({ boxId: +boxId })) || []
		const occupied = new Set<number>()
		for (const frame of frames) {
			const pos = Number(frame?.position)
			if (Number.isFinite(pos) && pos > 0) {
				occupied.add(pos)
			}
		}

		let position = 1
		while (occupied.has(position)) {
			position++
		}
		return position
	} catch (e) {
		console.error(e)
		throw e
	}
}

export async function addFrame(frameData) {
	try {
		const { id, position, boxId, type, leftId, rightId } = frameData

		if (leftId) {
			await db['frameside'].put({
				id: leftId,
			})
		}

		if (rightId) {
			await db['frameside'].put({
				id: rightId,
			})
		}
		await db['frame'].put({
			id,
			position,
			boxId,
			type,
			leftId,
			rightId,
		})
	} catch (e) {
		console.error(e)
		throw e
	}
}

export async function upsertFrame(frame: Frame): Promise<void> {
	await upsertEntityWithNumericID('frame', frame)
}

export async function moveFrame({
	boxId,
	removedIndex,
	addedIndex,
}: {
	removedIndex: number
	addedIndex?: number
	boxId: number
}) {
	removedIndex++

	if (addedIndex !== null) {
		addedIndex++
	}

	let tmpFrames = await getFrames({ boxId: +boxId })

	// remove frame
	tmpFrames.forEach((v) => {
		if (v.position === removedIndex) {
			v.position = -1
		}
	})

	// update other frame positions
	let i = 1
	tmpFrames.forEach((v) => {
		if (i == addedIndex) {
			i++
		}
		if (v.position !== -1) {
			v.position = i
			i++
		}
	})

	// add frame back
	if (addedIndex !== null) {
		tmpFrames.forEach((v) => {
			if (v.position === -1) {
				v.position = addedIndex
			}
		})
	}

	// Update all frames in parallel
	const updatePromises = tmpFrames.map((v) => updateFrame(v))
	await Promise.all(updatePromises)
}

export async function moveFrameBetweenBoxes({
	fromBoxId,
	toBoxId,
	removedIndex,
	addedIndex,
}: {
	fromBoxId: number
	toBoxId: number
	removedIndex: number
	addedIndex: number
}) {
	if (fromBoxId === toBoxId) {
		await moveFrame({
			boxId: fromBoxId,
			removedIndex,
			addedIndex,
		})
		return
	}

	const sourceFrames = (await getFrames({ boxId: +fromBoxId })) || []
	const targetFrames = (await getFrames({ boxId: +toBoxId })) || []
	console.info('[hive-dnd] moveFrameBetweenBoxes:start', {
		fromBoxId,
		toBoxId,
		removedIndex,
		addedIndex,
		sourceCount: sourceFrames.length,
		targetCount: targetFrames.length,
	})

	if (removedIndex < 0 || removedIndex >= sourceFrames.length) {
		console.warn('[hive-dnd] moveFrameBetweenBoxes:invalid removedIndex', {
			removedIndex,
			sourceCount: sourceFrames.length,
		})
		return
	}

	const [movedFrame] = sourceFrames.splice(removedIndex, 1)
	if (!movedFrame) {
		return
	}

	const safeAddedIndex = Math.max(0, Math.min(addedIndex, targetFrames.length))
	movedFrame.boxId = +toBoxId
	targetFrames.splice(safeAddedIndex, 0, movedFrame)

	sourceFrames.forEach((frame, index) => {
		frame.position = index + 1
		frame.boxId = +fromBoxId
	})

	targetFrames.forEach((frame, index) => {
		frame.position = index + 1
		frame.boxId = +toBoxId
	})
	console.info('[hive-dnd] moveFrameBetweenBoxes:applying', {
		movedFrameId: movedFrame.id,
		sourceCountAfter: sourceFrames.length,
		targetCountAfter: targetFrames.length,
	})

	await Promise.all(
		[...sourceFrames, ...targetFrames].map((frame) => updateFrame(frame))
	)
}

export async function updateFrame(data: Frame) {
	try {
		return await db['frame'].put(data)
	} catch (e) {
		console.error(e)
		throw e
	}
}

export async function changeFramesType(ids: number[], type: FrameType) {
	try {
		await db['frame'].where('id').anyOf(ids).modify({ type })
	} catch (e) {
		console.error(e)
		throw e
	}
}

export async function removeFrame(frameId, boxId) {
	try {
		const frame = await getFrame(+frameId)

		if (!frame) {
			throw new Error(`Frame with id ${frameId} not found. Cannot remove.`)
		}

		await db['frame'].delete(+frameId)
	} catch (e) {
		console.error(e)
		throw e
	}
}

export function isFrameWithSides(frameType) {
	return (
		frameType === frameTypes.EMPTY_COMB ||
		frameType === frameTypes.FOUNDATION ||
		frameType === frameTypes.VOID
	)
}

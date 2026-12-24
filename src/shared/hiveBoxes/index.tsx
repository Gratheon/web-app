import { boxTypes } from '@/models/boxes.ts'
import { MAX_HIVE_BOX_WIDTH_FRAMES } from '@/page/hiveEdit/boxes/box/boxConstants'
import {
	LIST_SLOT_WIDTH_PX,
	VISUAL_FRAME_TOTAL_WIDTH_PX,
} from '@/page/hiveEdit/boxes/box/geometry'

import styles from './styles.module.less'

import Box from '@/page/hiveEdit/boxes/box'
import BoxButtons from '@/page/hiveEdit/boxes/box/boxButtons'
import FrameButtons from '@/page/hiveEdit/boxes/box/frameButtons'
import Gate from '@/page/hiveEdit/boxes/gate'
import Ventilation from '@/page/hiveEdit/boxes/ventilation'
import QueenExcluder from '@/page/hiveEdit/boxes/queenExcluder'
import FeederHorizontal from '@/page/hiveEdit/boxes/feederHorizontal'
import Bottom from '@/page/hiveEdit/boxes/bottom'
import Roof from '@/page/hiveEdit/boxes/roof'
import T from '@/shared/translate'
import Button from '@/shared/button'
import ListIcon from '@/icons/listIcon.tsx'
import TableIcon from '@/icons/tableIcon.tsx'

export default function HiveBoxes({
	boxes,

	inspectionId = null,
	apiaryId = null,
	hiveId = null,
	boxId = null,
	frameId = null,
	frameSideId = null,

	setDisplayMode = (s: string) => {},
	onBoxClick = (e: any) => {},
	onError = (e: any) => {},
	editable = true,
	displayMode = 'visual',
	selectedFrameIds = [] as number[],
	onFrameRangeSelect = undefined as ((frameId: number) => boolean) | undefined,
	// Add the new props
	frameSidesData = [], // Default to empty array
	onFrameImageClick = (imageUrl: string) => {}, // Default to no-op function
}): any {
	const boxesDivs = []
	const frameSlotWidth =
		displayMode === 'list' ? LIST_SLOT_WIDTH_PX : VISUAL_FRAME_TOTAL_WIDTH_PX
	const hiveStackStyle = {
		// Account for the section chrome and the reserved 38px action-button column.
		maxWidth: `${MAX_HIVE_BOX_WIDTH_FRAMES * frameSlotWidth + 72}px`,
	}
	let currentBoxSelected

	for (let box of boxes) {
		const isCurrentBoxSelected = box.id === parseInt(boxId, 10)
		const isSectionBox =
			box.type == boxTypes.DEEP ||
			box.type == boxTypes.SUPER ||
			box.type === boxTypes.LARGE_HORIZONTAL_SECTION
		if (isCurrentBoxSelected) {
			currentBoxSelected = box
		}

		boxesDivs.push(
			<div
				style={{ display: 'flex', justifyContent: 'center' }}
				onClick={(event) => {
					onBoxClick({ event, boxId: box.id })
				}}
			>
				<div className={`${styles.box} boxOuterClick`}>
					{isSectionBox && (
						<Box
							box={box}
							boxId={+boxId}
							frameId={frameId}
							frameSideId={frameSideId}
							hiveId={hiveId}
							apiaryId={apiaryId}
							editable={editable}
							selected={+boxId === box.id}
							displayMode={displayMode}
							selectedFrameIds={
								isCurrentBoxSelected ? selectedFrameIds : undefined
							}
							onFrameRangeSelect={onFrameRangeSelect}
							// Pass the props down to Box
							frameSidesData={frameSidesData}
							onFrameImageClick={onFrameImageClick}
						/>
					)}

					{box.type == boxTypes.GATE && (
						<Gate hiveId={hiveId} box={box} boxId={+boxId} />
					)}
					{box.type === boxTypes.VENTILATION && (
						<Ventilation selected={+boxId === box.id} />
					)}
					{box.type === boxTypes.QUEEN_EXCLUDER && (
						<QueenExcluder selected={+boxId === box.id} />
					)}
					{box.type === boxTypes.HORIZONTAL_FEEDER && (
						<FeederHorizontal selected={+boxId === box.id} />
					)}
					{box.type === boxTypes.BOTTOM && (
						<Bottom selected={+boxId === box.id} />
					)}
					{box.type === boxTypes.ROOF && (
						<Roof selected={+boxId === box.id} roofStyle={box.roofStyle} />
					)}
				</div>

				<div
					style={{
						display: 'flex',
						flexDirection: 'column',
						zIndex: box.position + 1,
						position: 'relative',
					}}
				>
					<div style="width:38px;"></div>

					{isCurrentBoxSelected && (
						<div style="position: absolute;">
							<BoxButtons onError={onError} box={box} />
						</div>
					)}
				</div>
			</div>
		)
	}

	if (boxesDivs.length === 0) {
		boxesDivs.push(
			<div style="padding:0 40px; box-sizing: border-box;">
				<T ctx="This is a message that will be displayed when there are no boxes in the hive. A deep is a type of a hive section, the big box">
					No sections in the hive yet, try adding a deep for the nest
				</T>
			</div>
		)
	}

	return (
		<>
			{/* Only show the header/buttons section when editable */}
			{editable && (
				<div className={styles.boxesMode}>
					<h3 style="display: flex;align-items: center;margin-right: 20px;margin-bottom: 5px;">
						<T ctx="This is a heading for a block that shows multiple physical parts (boxes,sections) of the vertical beehive">
							Hive sections
						</T>
					</h3>

					{currentBoxSelected &&
						(currentBoxSelected?.type == boxTypes.DEEP ||
							currentBoxSelected?.type == boxTypes.SUPER ||
							currentBoxSelected?.type ===
								boxTypes.LARGE_HORIZONTAL_SECTION) && (
							<div style="display:flex; align-items:right;">
								<FrameButtons
									box={currentBoxSelected}
									hiveId={hiveId}
									onError={onError}
								/>

								{displayMode == 'list' && (
									<Button onClick={() => setDisplayMode('visual')}>
										<ListIcon size={16} style="margin-right:0" />
									</Button>
								)}
								{displayMode == 'visual' && (
									<Button onClick={() => setDisplayMode('list')}>
										<TableIcon size={16} style="margin-right:0" />
									</Button>
								)}
							</div>
						)}
				</div>
			)}

			<div className={styles.hiveStack} style={hiveStackStyle}>
				{boxesDivs}
			</div>
		</>
	)
}

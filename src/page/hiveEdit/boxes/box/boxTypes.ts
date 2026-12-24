export type BoxType = {
	box: any
	boxId: number
	frameId: number
	frameSideId: number
	apiaryId: number
	hiveId: number
	editable?: boolean
	selected?: boolean
	displayMode: string
	selectedFrameIds?: number[]
	onFrameRangeSelect?: (frameId: number) => boolean
	frameSidesData?: any[]
	onFrameImageClick?: (imageUrl: string) => void
}

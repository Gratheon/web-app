export type QueenCellFile = {
	fileId?: number | string | null
	detectedQueenCups?: any[] | null
}

export type QueenCellFinding = {
	confidence: number
	frameSideId: number
}

function getConfidence(file?: QueenCellFile | null): number {
	const cups = file?.detectedQueenCups
	if (!Array.isArray(cups)) return 0
	return Math.max(0, ...cups.map((cup) => Number(cup?.c) || 0))
}

export function getQueenCellFinding(
	frame: any,
	remoteFiles: Record<number, QueenCellFile>
): QueenCellFinding | null {
	const findings = [
		[frame?.leftId, frame?.leftSide?.frameSideFile],
		[frame?.rightId, frame?.rightSide?.frameSideFile],
	].map(([sideId, localFile]) => {
		const remoteFile = remoteFiles[+sideId]
		const isSamePhoto =
			!localFile || +localFile.fileId === Number(remoteFile?.fileId)
		return {
			frameSideId: +sideId,
			confidence: Math.max(
				getConfidence(localFile),
				isSamePhoto ? getConfidence(remoteFile) : 0
			),
		}
	})
	const best = findings.reduce((a, b) => (b.confidence > a.confidence ? b : a))

	return best.confidence > 0 ? best : null
}

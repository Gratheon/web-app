import { useEffect, useState } from 'react'

import { apiClient } from '@/api'

import type { QueenCellFile } from './queenCells'

function getSidesKey(frames: any[]): string {
	return frames
		.flatMap((frame) => [
			[+frame.leftId, frame.leftSide?.frameSideFile?.fileId],
			[+frame.rightId, frame.rightSide?.frameSideFile?.fileId],
		])
		.filter(([sideId]) => sideId > 0)
		.map(([sideId, fileId]) => `${sideId}:${fileId || ''}`)
		.sort()
		.join(',')
}

export function useQueenCellFiles(
	frames: any[],
	enabled: boolean
): Record<number, QueenCellFile> {
	const [files, setFiles] = useState<Record<number, QueenCellFile>>({})
	const sidesKey = enabled ? getSidesKey(frames) : ''

	useEffect(() => {
		if (!sidesKey) return

		let cancelled = false
		const sideIds = sidesKey.split(',').map((side) => parseInt(side, 10))
		const fields = sideIds.map(
			(id) =>
				`side${id}: hiveFrameSideFile(frameSideId: "${id}") { detectedQueenCups file { id } }`
		)

		apiClient
			.query(`query boxQueenCells { ${fields.join(' ')} }`, {})
			.toPromise()
			.then((result: any) => {
				if (cancelled || !result.data || result.degradedService) return
				setFiles(
					Object.fromEntries(
						sideIds.map((id) => {
							const file = result.data[`side${id}`]
							return [
								id,
								{
									fileId: file?.file?.id,
									detectedQueenCups: file?.detectedQueenCups,
								},
							]
						})
					)
				)
			})
			.catch((error) => {
				console.error('Failed to load queen cells of the hive section:', error)
			})

		return () => {
			cancelled = true
		}
	}, [sidesKey])

	return files
}

import T from '@/shared/translate'

type Props = {
	detectedQueenCups?: any[] | null
}

export default function QueenCellNotice({ detectedQueenCups }: Props) {
	const confidence = Math.max(
		0,
		...(detectedQueenCups || []).map((cup) => Number(cup?.c) || 0)
	)

	if (confidence <= 0) return null

	return (
		<div style={{ fontSize: 13, color: '#b42318', marginBottom: 8 }}>
			<T>Queen cell found on this photo</T> ({Math.round(confidence * 100)}%)
		</div>
	)
}

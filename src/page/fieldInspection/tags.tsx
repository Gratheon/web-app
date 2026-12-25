import T from '@/shared/translate'

export const TAGS = [
	'QUEEN_SEEN',
	'EGGS',
	'QUEEN_CELLS',
	'VARROA',
	'LOW_FOOD',
] as const

export function TagLabel({ tag }: { tag: string }) {
	switch (tag) {
		case 'QUEEN_SEEN':
			return <T>Queen seen</T>
		case 'EGGS':
			return <T ctx="bee eggs seen in the cells of a frame">Eggs</T>
		case 'QUEEN_CELLS':
			return <T>Queen cells</T>
		case 'VARROA':
			return <T>Varroa</T>
		case 'LOW_FOOD':
			return <T ctx="bee colony has little honey left">Low food</T>
		default:
			return <>{tag}</>
	}
}

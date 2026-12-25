import HivePlaceholderIcon from '@/icons/hive'
import HiveIcon from '@/shared/hive'

export default function HivePicture({ hive }: { hive: any }) {
	// HiveIcon draws boxes in array order, from the top one down
	const boxes = [...(hive?.boxes || [])].sort(
		(a, b) => Number(b.position || 0) - Number(a.position || 0)
	)
	return boxes.length > 0 ? (
		<HiveIcon boxes={boxes} size={36} hiveType={hive.hiveType} />
	) : (
		<HivePlaceholderIcon size={28} />
	)
}

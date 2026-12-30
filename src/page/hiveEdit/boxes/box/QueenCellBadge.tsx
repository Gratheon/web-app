import { Link } from 'react-router-dom'

import WarnIcon from '@/icons/warn'
import { useTranslation as t } from '@/shared/translate'

import styles from './index.module.less'

type QueenCellBadgeProps = {
	confidence: number
	url: string
}

export default function QueenCellBadge({
	confidence,
	url,
}: QueenCellBadgeProps) {
	const label = `${t('Queen cell found on this photo')} (${Math.round(confidence * 100)}%)`

	return (
		<Link
			to={url}
			replace
			draggable={false}
			className={styles.queenCellBadge}
			title={label}
			aria-label={label}
		>
			<WarnIcon size={16} />
		</Link>
	)
}

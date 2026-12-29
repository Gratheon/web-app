import {
	FieldInspection,
	FieldMedia,
	hasPhoto,
	updateFieldInspection,
} from '@/models/fieldInspection'
import { useTranslation as t } from '@/shared/translate'

import styles from './styles.module.less'

/** Frames of one section as seen from above, to find the right one in the hive. */
export default function FrameMap({
	inspection,
	media,
	section,
}: {
	inspection: FieldInspection
	media: FieldMedia[]
	section: number
}) {
	const { hiveId, steps, currentStep, entries } = inspection
	const frameLabel = t('Frame')
	const sectionSteps = steps
		.map((step, index) => ({ step, index }))
		.filter(({ step }) => step.section === section)
	const frames = [...new Set(sectionSteps.map(({ step }) => step.frame))]

	return (
		<div className={styles.map}>
			{frames.map((frame) => {
				const sides = sectionSteps.filter(({ step }) => step.frame === frame)
				const isCurrent = sides.some(({ index }) => index === currentStep)
				return (
					<button
						key={frame}
						type="button"
						aria-label={`${frameLabel} ${frame}`}
						aria-current={isCurrent ? 'step' : undefined}
						className={styles.mapFrame}
						onClick={() =>
							updateFieldInspection(hiveId, { currentStep: sides[0].index })
						}
					>
						<span className={styles.mapSides}>
							{sides.map(({ step, index }) => (
								<i
									key={step.frameSideId}
									className={[
										hasPhoto(step, media)
											? styles.mapDone
											: entries[String(step.frameSideId)]?.skipped
												? styles.mapSkipped
												: '',
										index === currentStep ? styles.mapCurrent : '',
									].join(' ')}
								/>
							))}
						</span>
						{frame}
					</button>
				)
			})}
		</div>
	)
}

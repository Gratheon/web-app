import type { FieldNotes } from '@/models/fieldInspection'
import { TagLabel } from '@/page/fieldInspection/tags'
import T from '@/shared/translate'

import styles from './fieldNotes.module.less'

type Position = { section?: number; frame?: number; side?: 'left' | 'right' }

export default function FieldNotesView({
	fieldNotes,
}: {
	fieldNotes: FieldNotes
}) {
	const { notes, sidesWithoutPhoto } = fieldNotes
	if (!notes.length && !sidesWithoutPhoto.length) return null

	return (
		<section className={styles.fieldNotes}>
			<h2>
				<T>Inspection notes</T>
			</h2>
			{notes.map((note) => (
				<article key={note.frameSideId ?? 'hive'}>
					<h3>
						{note.frameSideId === null ? (
							<T>Whole hive</T>
						) : (
							<PositionLabel {...note} />
						)}
					</h3>
					{note.tags.length > 0 && (
						<ul className={styles.tags}>
							{note.tags.map((tag) => (
								<li key={tag}>
									<TagLabel tag={tag} />
								</li>
							))}
						</ul>
					)}
					{note.text && <p>{note.text}</p>}
					{note.audio.map(({ url, transcript }) => (
						<div key={url}>
							{transcript && <p>{transcript}</p>}
							<audio controls preload="none" src={url} />
						</div>
					))}
				</article>
			))}
			{sidesWithoutPhoto.length > 0 && (
				<details>
					<summary>
						<T>Frame sides without a photo</T>: {sidesWithoutPhoto.length}
					</summary>
					<ul>
						{sidesWithoutPhoto.map((position) => (
							<li
								key={`${position.section}-${position.frame}-${position.side}`}
							>
								<PositionLabel {...position} />
							</li>
						))}
					</ul>
				</details>
			)}
		</section>
	)
}

function PositionLabel({ section, frame, side }: Position) {
	return (
		<>
			<T>Section</T> {section}, <T>Frame</T> {frame},{' '}
			{side === 'left' ? <T>left side</T> : <T>right side</T>}
		</>
	)
}

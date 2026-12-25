import { useState } from 'react'

import {
	addAudio,
	deleteMedia,
	EMPTY_ENTRY,
	FieldInspection,
	FieldMedia,
	updateEntry,
	updateMedia,
} from '@/models/fieldInspection'
import TrashIcon from '@/icons/trashIcon'
import T, { useTranslation as t } from '@/shared/translate'

import styles from './styles.module.less'
import { TagLabel, TAGS } from './tags'
import { useObjectUrl } from './useObjectUrl'
import VoiceRecorder from './VoiceRecorder'

/** Mount it with `key={noteKey}`: the text field keeps its own state while typing. */
export default function NoteEditor({
	inspection,
	noteKey,
	media,
	canRecord = true,
}: {
	inspection: FieldInspection
	noteKey: string
	media: FieldMedia[]
	canRecord?: boolean
}) {
	const { hiveId } = inspection
	const entry = inspection.entries[noteKey] || EMPTY_ENTRY
	const [text, setText] = useState(entry.text)
	const label = t('Note')
	const recordings = media.filter(
		(item) => item.kind === 'audio' && item.key === noteKey && !item.discarded
	)

	return (
		<div className={styles.note}>
			<div className={styles.tags}>
				{TAGS.map((tag) => {
					const isSelected = entry.tags.includes(tag)
					return (
						<button
							key={tag}
							type="button"
							className={styles.tag}
							aria-pressed={isSelected}
							onClick={() =>
								updateEntry(hiveId, noteKey, {
									tags: isSelected
										? entry.tags.filter((item) => item !== tag)
										: [...entry.tags, tag],
								})
							}
						>
							<TagLabel tag={tag} />
						</button>
					)
				})}
			</div>
			{canRecord && (
				<VoiceRecorder
					onRecorded={(file) => addAudio(inspection, noteKey, file)}
				/>
			)}
			{recordings.map((item) => (
				<Recording key={item.id} item={item} />
			))}
			<textarea
				className={styles.text}
				rows={2}
				aria-label={label}
				placeholder={label}
				value={text}
				onInput={(event) => {
					const { value } = event.target as HTMLTextAreaElement
					setText(value)
					updateEntry(hiveId, noteKey, { text: value })
				}}
			/>
		</div>
	)
}

function Recording({ item }: { item: FieldMedia }) {
	const url = useObjectUrl(item.file)
	const transcriptLabel = t('Transcript')
	const deleteLabel = t('Delete voice note')

	return (
		<div className={styles.voiceNote}>
			<div className={styles.player}>
				<audio controls src={url} />
				<button
					type="button"
					className={styles.iconButton}
					title={deleteLabel}
					aria-label={deleteLabel}
					onClick={() => deleteMedia(item.id)}
				>
					<TrashIcon size={20} />
				</button>
			</div>
			{item.status === 'new' ? (
				<p className={styles.hint}>
					<T>The text appears after the recording is uploaded.</T>
				</p>
			) : (
				<>
					{item.transcript === null && (
						<p className={styles.hint}>
							<T>
								The recording is saved, but it was not transcribed. You can type
								the text.
							</T>
						</p>
					)}
					<TranscriptField item={item} label={transcriptLabel} />
				</>
			)}
		</div>
	)
}

function TranscriptField({ item, label }: { item: FieldMedia; label: string }) {
	const [text, setText] = useState(item.transcript || '')

	return (
		<textarea
			className={styles.text}
			rows={2}
			aria-label={label}
			placeholder={label}
			value={text}
			onInput={(event) => {
				const { value } = event.target as HTMLTextAreaElement
				setText(value)
				updateMedia(item.id, { transcript: value })
			}}
		/>
	)
}

import React from 'react'
import { useMutation } from 'urql'
import { gql } from '@/api'
import TrashIcon from '@/icons/trashIcon'
import Button from '@/shared/button'
import { formatDateTimeByLocale } from '@/shared/dateLocale'
import inputStyles from '@/shared/input/styles.module.less'
import MessageError from '@/shared/messageError'
import Modal from '@/shared/modal'
import T, { useTranslation as t } from '@/shared/translate'
import styles from './styles.module.less'
import type { CalendarItem } from './types'

const MAX_TEXT_LENGTH = 1000

const ADD_CALENDAR_EVENT = gql`
	mutation addCalendarEvent($event: CalendarEventInput!) {
		addCalendarEvent(event: $event) {
			id
		}
	}
`

const DELETE_CALENDAR_EVENT = gql`
	mutation deleteCalendarEvent($id: ID!) {
		deleteCalendarEvent(id: $id)
	}
`

type Props = {
	day: string
	items: CalendarItem[]
	onClose: () => void
	onAdded: () => void
	onDeleted: () => void
}

export default function DayEventsModal({
	day,
	items,
	onClose,
	onAdded,
	onDeleted,
}: Props) {
	const [text, setText] = React.useState('')
	const [error, setError] = React.useState<any>(null)
	const [addState, addCalendarEvent] = useMutation(ADD_CALENDAR_EVENT)
	const [deleteState, deleteCalendarEvent] = useMutation(DELETE_CALENDAR_EVENT)
	const textareaRef = React.useRef<HTMLTextAreaElement>(null)
	const deleteLabel = t('Delete event')

	React.useEffect(() => {
		textareaRef.current?.focus()
	}, [])

	const handleSubmit = async (e: any) => {
		e.preventDefault()
		const trimmed = text.trim()
		if (!trimmed || addState.fetching) return

		setError(null)
		const result = await addCalendarEvent({
			event: { date: day, text: trimmed },
		})
		if (result.error) {
			setError(result.error)
			return
		}
		onAdded()
	}

	const handleDelete = async (id: string) => {
		setError(null)
		const result = await deleteCalendarEvent({ id })
		if (result.error) {
			setError(result.error)
			return
		}
		onDeleted()
	}

	return (
		<Modal
			title={formatDateTimeByLocale(`${day}T00:00:00.000Z`, {
				dateStyle: 'full',
				timeZone: 'UTC',
			})}
			onClose={onClose}
		>
			<div>
				<MessageError error={error} />
				{items.length > 0 && (
					<ul className={styles.dayItems}>
						{items.map((item) => (
							<li key={item.id}>
								<span className={styles.eventText}>{item.label.fallback}</span>
								{item.sourceType === 'CUSTOM_EVENT' && item.source.sourceId && (
									<Button
										size="small"
										iconOnly
										title={deleteLabel}
										aria-label={deleteLabel}
										disabled={deleteState.fetching}
										onClick={() => handleDelete(item.source.sourceId!)}
									>
										<TrashIcon />
									</Button>
								)}
							</li>
						))}
					</ul>
				)}
				<form onSubmit={handleSubmit}>
					<label className={inputStyles.label} htmlFor="calendar-event-text">
						<T>New event</T>
					</label>
					<textarea
						id="calendar-event-text"
						ref={textareaRef}
						className={inputStyles.input}
						rows={3}
						maxLength={MAX_TEXT_LENGTH}
						value={text}
						onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
					/>
					<div className={styles.modalActions}>
						<Button
							type="submit"
							color="green"
							loading={addState.fetching}
							disabled={!text.trim()}
						>
							<T>Add event</T>
						</Button>
					</div>
				</form>
			</div>
		</Modal>
	)
}

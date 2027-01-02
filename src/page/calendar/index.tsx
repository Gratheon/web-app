import React from 'react'
import { gql, useQuery } from '@/api'
import { formatDateTimeByLocale } from '@/shared/dateLocale'
import T, { useTranslation as t } from '@/shared/translate'
import styles from './styles.module.less'
import Button from '@/shared/button'
import LeftChevron from '@/icons/leftChevron'
import RightChevron from '@/icons/rightChevron'
import PlusIcon from '@/icons/plusIcon'
import DayEventsModal from './DayEventsModal'
import CalendarItemText from './CalendarItemText'
import { listQueens } from './queenStages'
import type { CalendarItem } from './types'

const CALENDAR_QUERY = gql`
	query calendar($input: CalendarInput!) {
		calendar(input: $input) {
			range {
				from
				to
				capped
			}
			items {
				id
				kind
				sourceType
				date
				templateKey
				reminderStatus
				legalDisclaimerKey
				label {
					translationKey
					fallback
					args
				}
				details {
					translationKey
					fallback
					args
				}
				hive {
					id
					hiveNumber
				}
				apiary {
					id
					name
				}
				source {
					sourceType
					sourceId
					hiveId
					apiaryId
					familyId
					templateKey
				}
			}
			inspectionRecency {
				latestAt
				isInsideSelectedRange
				hive {
					id
					hiveNumber
				}
				latestInspection {
					id
					hiveId
					added
				}
			}
		}
	}
`

const HIVES_QUERY = gql`
	query HIVES {
		apiaries {
			id
			name
			hives {
				id
				hiveNumber
				families {
					id
					name
				}
			}
		}
		warehouseQueens {
			id
			name
		}
	}
`

function dayKey(value: string) {
	return new Date(value).toISOString().slice(0, 10)
}

function calendarStartDate(baseDate: Date) {
	const date = new Date(baseDate)
	date.setUTCHours(0, 0, 0, 0)
	date.setUTCDate(date.getUTCDate() - 28)
	// Keep the grid aligned to UTC day keys, starting each row on Saturday.
	date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 1) % 7))
	return date
}

function sourceHref(item: CalendarItem) {
	if (!item.source?.apiaryId || !item.source?.hiveId) return null
	if (item.sourceType === 'INSPECTION' && item.source.sourceId) {
		return `/apiaries/${item.source.apiaryId}/hives/${item.source.hiveId}/inspections/${item.source.sourceId}`
	}
	return `/apiaries/${item.source.apiaryId}/hives/${item.source.hiveId}`
}

function dotClass(item: CalendarItem) {
	if (item.kind === 'USER_EVENT') return styles.eventDot
	return item.kind === 'GENERATED_REMINDER'
		? styles.reminderDot
		: styles.recordDot
}

function timelineClass(item: CalendarItem) {
	if (item.kind === 'USER_EVENT') return styles.eventItem
	return item.kind === 'GENERATED_REMINDER'
		? styles.reminderItem
		: styles.recordItem
}

function timelineDate(item: CalendarItem) {
	// Custom events and queen stages are whole-day: a local time would show a meaningless hour or the previous day.
	return item.kind === 'USER_EVENT' || item.sourceType === 'QUEEN_MILESTONE'
		? formatDateTimeByLocale(item.date, {
				dateStyle: 'medium',
				timeZone: 'UTC',
			})
		: new Date(item.date).toLocaleString()
}

export default function CalendarPage() {
	const [baseDate, setBaseDate] = React.useState(() => new Date())
	const [apiaryId, setApiaryId] = React.useState<string | null>(null)
	const [hiveId, setHiveId] = React.useState<string | null>(null)
	const [sourceTypes, setSourceTypes] = React.useState<string[]>([
		'INSPECTION',
		'TREATMENT_REMINDER',
		'QUEEN_MILESTONE',
		'CUSTOM_EVENT',
	])
	const [queenId, setQueenId] = React.useState<string | null>(null)
	const [selectedDay, setSelectedDay] = React.useState<string | null>(null)
	const addEventLabel = t('Add event')
	// Hooks must not be called inside the item loop: the number of items changes between renders.
	const generatedReminderLabel = t('Generated reminder')
	const historicalRecordLabel = t('Historical record')
	const userEventLabel = t('My event')
	const allQueensLabel = t('All queens')
	const unnamedQueenLabel = t('Unnamed Queen')
	const previousMonthLabel = t('Previous Month')
	const nextMonthLabel = t('Next Month')
	const [activeTab, setActiveTab] = React.useState<'calendar' | 'chronology'>(
		'calendar'
	)

	const { data: hivesData } = useQuery(HIVES_QUERY)
	const apiaries = hivesData?.apiaries || []
	const queens = React.useMemo(
		() => listQueens(hivesData, apiaryId, hiveId),
		[hivesData, apiaryId, hiveId]
	)

	const input = React.useMemo(() => {
		const fromDate = calendarStartDate(baseDate)
		const toDate = new Date(baseDate)
		toDate.setUTCDate(toDate.getUTCDate() + 28)

		const inp: any = {
			from: fromDate.toISOString(),
			to: toDate.toISOString(),
		}

		if (apiaryId) inp.apiaryId = apiaryId
		if (hiveId) inp.hiveId = hiveId
		if (sourceTypes.length > 0) inp.sourceTypes = sourceTypes

		return inp
	}, [baseDate, apiaryId, hiveId, sourceTypes])

	const { data, loading, error, reexecuteQuery } = useQuery(CALENDAR_QUERY, {
		variables: { input },
	})
	const payload = data?.calendar
	// The API treats an empty source-type list as "all", so preserve an empty UI selection here.
	const items: CalendarItem[] = React.useMemo(() => {
		const all: CalendarItem[] =
			sourceTypes.length > 0 ? [...(payload?.items || [])] : []
		all.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
		if (!queenId) return all
		return all.filter(
			(item) =>
				item.sourceType !== 'QUEEN_MILESTONE' ||
				String(item.source.familyId) === queenId
		)
	}, [payload, sourceTypes, queenId])
	const hasQueenStages = items.some(
		(item) => item.sourceType === 'QUEEN_MILESTONE'
	)

	const grouped = React.useMemo(() => {
		const map = new Map<string, CalendarItem[]>()
		items.forEach((item) => {
			const key = dayKey(item.date)
			map.set(key, [...(map.get(key) || []), item])
		})
		return map
	}, [items])

	const days = React.useMemo(() => {
		const fromDate = calendarStartDate(baseDate)
		return Array.from({ length: 56 }, (_, index) => {
			const d = new Date(fromDate)
			d.setUTCDate(d.getUTCDate() + index)
			return dayKey(d.toISOString())
		})
	}, [baseDate])

	const monthLabel = React.useCallback((day: string) => {
		return formatDateTimeByLocale(new Date(day), {
			month: 'short',
			timeZone: 'UTC',
		})
	}, [])

	const weekdays = Array.from({ length: 7 }, (_, index) => {
		const date = new Date(Date.UTC(2024, 0, 6 + index, 12))
		return {
			short: formatDateTimeByLocale(date, {
				weekday: 'short',
				timeZone: 'UTC',
			}),
			full: formatDateTimeByLocale(date, {
				weekday: 'long',
				timeZone: 'UTC',
			}),
		}
	})

	const availableHives = React.useMemo(() => {
		if (!apiaryId) return []
		const apiary = apiaries.find((a: any) => a.id === apiaryId)
		return apiary?.hives || []
	}, [apiaries, apiaryId])

	const toggleSourceType = (type: string) => {
		setSourceTypes((prev) =>
			prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
		)
	}

	const reload = () => reexecuteQuery({ requestPolicy: 'network-only' })

	const handleSaved = (sourceType: string) => {
		setSelectedDay(null)
		if (sourceTypes.includes(sourceType)) {
			reload()
		} else {
			// Changing the filter refetches the query and makes the new event visible.
			toggleSourceType(sourceType)
		}
	}

	return (
		<main className={styles.calendarPage}>
			<header className={styles.header}>
				<h1>
					<T>Calendar</T>
				</h1>
				<p>
					<T>
						Historical hive activity and approved beekeeping reminders in one
						bounded view.
					</T>
				</p>
				{payload?.range?.capped && (
					<p className={styles.warning}>
						<T>
							The selected date range was capped to the supported Calendar
							window.
						</T>
					</p>
				)}

				<div className={styles.filters}>
					<select
						value={apiaryId || ''}
						onChange={(e) => {
							setApiaryId((e.target as HTMLSelectElement).value || null)
							setHiveId(null)
							setQueenId(null)
						}}
						className={styles.select}
					>
						<option value="">
							<T>All Apiaries</T>
						</option>
						{apiaries.map((a: any) => (
							<option key={a.id} value={a.id}>
								{a.name || `Apiary ${a.id}`}
							</option>
						))}
					</select>

					<select
						value={hiveId || ''}
						onChange={(e) => {
							setHiveId((e.target as HTMLSelectElement).value || null)
							setQueenId(null)
						}}
						disabled={!apiaryId}
						className={styles.select}
					>
						<option value="">
							<T>All Hives</T>
						</option>
						{availableHives.map((h: any) => (
							<option key={h.id} value={h.id}>
								<T>Hive</T> {h.hiveNumber || h.id}
							</option>
						))}
					</select>

					{queens.length > 0 && (
						<select
							value={queenId || ''}
							aria-label={allQueensLabel}
							onChange={(e) =>
								setQueenId((e.target as HTMLSelectElement).value || null)
							}
							disabled={!sourceTypes.includes('QUEEN_MILESTONE')}
							className={styles.select}
						>
							<option value="">{allQueensLabel}</option>
							{queens.map((queen) => (
								<option key={queen.id} value={queen.id}>
									{queen.name || unnamedQueenLabel}
								</option>
							))}
						</select>
					)}

					<div className={styles.checkboxGroup}>
						<label>
							<input
								type="checkbox"
								checked={sourceTypes.includes('INSPECTION')}
								onChange={() => toggleSourceType('INSPECTION')}
							/>{' '}
							<T>Inspections</T>
						</label>
						<label>
							<input
								type="checkbox"
								checked={sourceTypes.includes('HIVE_LOG')}
								onChange={() => toggleSourceType('HIVE_LOG')}
							/>{' '}
							<T>Logs</T>
						</label>
						<label>
							<input
								type="checkbox"
								checked={sourceTypes.includes('TREATMENT_REMINDER')}
								onChange={() => toggleSourceType('TREATMENT_REMINDER')}
							/>{' '}
							<T>Treatments</T>
						</label>
						<label>
							<input
								type="checkbox"
								checked={sourceTypes.includes('QUEEN_MILESTONE')}
								onChange={() => toggleSourceType('QUEEN_MILESTONE')}
							/>{' '}
							<T>Queens</T>
						</label>
						<label>
							<input
								type="checkbox"
								checked={sourceTypes.includes('CUSTOM_EVENT')}
								onChange={() => toggleSourceType('CUSTOM_EVENT')}
							/>{' '}
							<T>My events</T>
						</label>
					</div>
					<div className={styles.controls}>
						<Button
							type="button"
							title={previousMonthLabel}
							aria-label={previousMonthLabel}
							onClick={() => {
								const d = new Date(baseDate)
								d.setMonth(d.getMonth() - 1)
								setBaseDate(d)
							}}
						>
							<LeftChevron />
						</Button>

						<Button type="button" onClick={() => setBaseDate(new Date())}>
							<T>Today</T>
						</Button>

						<Button
							type="button"
							title={nextMonthLabel}
							aria-label={nextMonthLabel}
							onClick={() => {
								const d = new Date(baseDate)
								d.setMonth(d.getMonth() + 1)
								setBaseDate(d)
							}}
						>
							<RightChevron />
						</Button>
					</div>
				</div>
			</header>
			{loading && (
				<p className={styles.loading}>
					<T>Loading calendar…</T>
				</p>
			)}
			{error && (
				<p className={styles.error}>
					<T>Calendar could not be loaded.</T> {error.message}
				</p>
			)}
			{data &&
				queens.length > 0 &&
				sourceTypes.includes('QUEEN_MILESTONE') &&
				!hasQueenStages && (
					<p className={styles.hint}>
						<T>
							No queen stages in this period. Click a day and record a stage to
							see the forecast of the queen cycle.
						</T>
					</p>
				)}
			<div className={styles.tabs} role="tablist" aria-label="Calendar views">
				<button
					type="button"
					role="tab"
					aria-selected={activeTab === 'calendar'}
					aria-controls="calendar-tab-panel"
					id="calendar-tab"
					className={activeTab === 'calendar' ? styles.activeTab : ''}
					onClick={() => setActiveTab('calendar')}
				>
					<T>Calendar</T>
				</button>
				<button
					type="button"
					role="tab"
					aria-selected={activeTab === 'chronology'}
					aria-controls="chronology-tab-panel"
					id="chronology-tab"
					className={activeTab === 'chronology' ? styles.activeTab : ''}
					onClick={() => setActiveTab('chronology')}
				>
					<T>Chronology</T>
				</button>
			</div>
			{activeTab === 'calendar' && (
				<div
					id="calendar-tab-panel"
					role="tabpanel"
					aria-labelledby="calendar-tab"
					className={styles.tabPanel}
				>
					<section className={styles.grid} aria-label="Calendar month grid">
						{weekdays.map((weekday) => (
							<div className={styles.weekdayHeader} key={weekday.full}>
								<abbr title={weekday.full}>{weekday.short}</abbr>
							</div>
						))}
						{days.map((day) => {
							const date = new Date(`${day}T00:00:00.000Z`)
							const isToday = dayKey(new Date().toISOString()) === day
							const isWeekend = date.getUTCDay() === 0 || date.getUTCDay() === 6
							const weekdayLabel = formatDateTimeByLocale(date, {
								weekday: 'short',
								timeZone: 'UTC',
							})
							const dayOfMonth = date.getUTCDate()
							return (
								<div
									key={day}
									className={`${styles.day} ${
										isWeekend ? styles.weekend : ''
									} ${isToday ? styles.today : ''}`}
									onClick={() => setSelectedDay(day)}
								>
									<button
										type="button"
										className={styles.addEvent}
										title={addEventLabel}
										aria-label={`${addEventLabel}: ${day}`}
									>
										<PlusIcon />
									</button>
									<span className={styles.mobileWeekday}>{weekdayLabel}</span>
									<strong>
										{dayOfMonth}
										{dayOfMonth === 1 && (
											<span className={styles.monthLabel}>
												{' '}
												{monthLabel(day)}
											</span>
										)}
									</strong>
									{(grouped.get(day) || []).slice(0, 3).map((item) => (
										<span
											key={item.id}
											className={dotClass(item)}
											title={item.label.fallback}
										>
											<CalendarItemText item={item} />
										</span>
									))}
								</div>
							)
						})}
					</section>
					<section className={styles.recency}>
						<h2>
							<T>Inspection recency</T>
						</h2>
						{(payload?.inspectionRecency || []).map((entry) => (
							<p key={entry.hive.id}>
								<T>Hive</T> {entry.hive.hiveNumber || entry.hive.id}:{' '}
								{entry.latestAt ? (
									new Date(entry.latestAt).toLocaleDateString()
								) : (
									<T>No inspections yet</T>
								)}{' '}
								{!entry.isInsideSelectedRange && entry.latestAt ? (
									<span>
										{' '}
										(<T>outside selected range</T>)
									</span>
								) : null}
							</p>
						))}
					</section>
				</div>
			)}
			{activeTab === 'chronology' && (
				<section
					id="chronology-tab-panel"
					role="tabpanel"
					aria-labelledby="chronology-tab"
					className={`${styles.timeline} ${styles.tabPanel}`}
				>
					<h2>
						<T>Chronology</T>
					</h2>
					{items.map((item) => {
						const href = sourceHref(item)
						return (
							<article key={item.id} className={timelineClass(item)}>
								<time>{timelineDate(item)}</time>
								<h3 className={styles.eventText}>
									<CalendarItemText item={item} />
								</h3>
								<p>
									{item.details?.fallback ||
										(item.kind === 'GENERATED_REMINDER'
											? generatedReminderLabel
											: item.kind === 'USER_EVENT'
												? userEventLabel
												: historicalRecordLabel)}
								</p>
								{href && (
									<a href={href}>
										<T>Open source context</T>
									</a>
								)}
							</article>
						)
					})}
				</section>
			)}
			{selectedDay && (
				<DayEventsModal
					day={selectedDay}
					items={grouped.get(selectedDay) || []}
					onClose={() => setSelectedDay(null)}
					queens={queens}
					selectedQueenId={queenId}
					onAdded={() => handleSaved('CUSTOM_EVENT')}
					onQueenStageSaved={(familyId) => {
						if (queenId) setQueenId(familyId)
						handleSaved('QUEEN_MILESTONE')
					}}
					onDeleted={reload}
				/>
			)}
		</main>
	)
}

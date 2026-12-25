import { useEffect, useMemo, useRef, useState } from 'react'

import { apiClient } from '@/api'

import { buildTelemetryQuery, getTelemetryTimeWindow } from '../time/telemetry'

type Entry = { data?: Record<string, any>; failed?: boolean }

/**
 * Telemetry of the given hives, loaded per hive, so that selecting one more
 * hive neither reloads nor hides the others. `hiveIds` must be memoized.
 */
export function useTelemetry(
	hiveIds: string[],
	days: number,
	window: ReturnType<typeof getTelemetryTimeWindow>,
	skip: boolean
) {
	const requested = useRef(new Set<string>())
	const [entries, setEntries] = useState<Record<string, Entry>>({})
	const prefix = `${window.timeTo}:${days}:`

	useEffect(() => {
		if (skip) return
		for (const id of hiveIds) {
			const key = prefix + id
			if (requested.current.has(key)) continue
			requested.current.add(key)

			apiClient
				.query(
					buildTelemetryQuery([{ id }])!,
					{ days, ...window },
					{ requestPolicy: 'network-only' }
				)
				.toPromise()
				.then((result) => {
					// Offline, the exchange clears `error` and answers without telemetry
					const failed = Boolean(result.error || (result as any).originalError)
					return { data: result.data, failed }
				})
				.catch(() => ({ failed: true }))
				.then((entry) => {
					setEntries((current) => ({ ...current, [key]: entry }))
				})
		}
	}, [hiveIds, days, window, prefix, skip])

	return useMemo(() => {
		const selected = hiveIds.map((id) => entries[prefix + id])
		return {
			data: Object.assign({}, ...selected.map((entry) => entry?.data)),
			loadingIds: skip ? [] : hiveIds.filter((_, index) => !selected[index]),
			failedIds: hiveIds.filter((_, index) => selected[index]?.failed),
		}
	}, [hiveIds, entries, prefix, skip])
}

import { useMemo } from 'react'
import { gql, useQuery } from 'urql'

import {
	findExplainingLog,
	type Anomaly,
	type AnomalyLog,
	type ExplainedAnomaly,
} from './anomalies'

const ANOMALIES_QUERY = gql`
	query anomalies($hiveIds: [ID!]!, $timeFrom: DateTime!, $timeTo: DateTime!) {
		anomalies(hiveIds: $hiveIds, timeFrom: $timeFrom, timeTo: $timeTo) {
			... on AnomalyList {
				anomalies {
					id
					hiveId
					metricType
					kind
					startedAt
					changeValue
					feedback
				}
			}
			... on TelemetryError {
				message
			}
		}
	}
`

const EMPTY_QUERY = gql`
	query noHiveLogs {
		__typename
	}
`

function buildLogsQuery(hiveIds: string[]) {
	if (hiveIds.length === 0) return EMPTY_QUERY
	const fields = hiveIds.map(
		(id) =>
			`hive_${id}: hiveLogs(hiveId: "${id}", limit: 300) { action title createdAt }`
	)
	return gql`query anomalyHiveLogs { ${fields.join('\n')} }`
}

/** Unusual weight changes, the latest first, matched with the hive log. */
export function useAnomalies(
	hiveIds: string[],
	timeFrom: string,
	timeTo: string,
	enabled: boolean
) {
	const [{ data }, refetch] = useQuery({
		query: ANOMALIES_QUERY,
		variables: { hiveIds, timeFrom, timeTo },
		pause: !enabled || hiveIds.length === 0,
	})
	const found: Anomaly[] | undefined = enabled
		? data?.anomalies?.anomalies
		: undefined

	const logHiveIds = [...new Set(found?.map((item) => item.hiveId))]
		.sort()
		.join()
	const logsQuery = useMemo(
		() => buildLogsQuery(logHiveIds ? logHiveIds.split(',') : []),
		[logHiveIds]
	)
	const [{ data: logs, fetching: logsFetching }] = useQuery({
		query: logsQuery,
		pause: !logHiveIds,
	})

	const anomalies = useMemo(() => {
		// Explained losses must not flash as alarming while logs are loading
		if (!found || (found.length > 0 && logsFetching)) return []
		return found
			.map((anomaly): ExplainedAnomaly => {
				const hiveLogs: AnomalyLog[] = logs?.[`hive_${anomaly.hiveId}`] || []
				return { ...anomaly, log: findExplainingLog(anomaly, hiveLogs) }
			})
			.reverse()
	}, [found, logs, logsFetching])

	return {
		anomalies,
		isLoaded: Boolean(found),
		refetch: () => refetch({ requestPolicy: 'network-only' }),
	}
}

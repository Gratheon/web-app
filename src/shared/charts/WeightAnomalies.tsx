import { gql, useMutation, useQuery } from '@/api'
import { formatDateTimeByLocale } from '@/shared/dateLocale'
import ErrorMsg from '@/shared/messageError'
import T, { useTranslation as t } from '@/shared/translate'
import { needsAttention, type ExplainedAnomaly } from './anomalies'
import styles from './WeightAnomalies.module.less'

const MAX_VISIBLE = 10

const FEEDBACK_MUTATION = gql`
	mutation setAnomalyFeedback($id: ID!, $feedback: AnomalyFeedback) {
		setAnomalyFeedback(id: $id, feedback: $feedback) {
			... on Anomaly {
				id
				feedback
			}
			... on TelemetryError {
				message
				code
			}
		}
	}
`

const ANOMALY_RULES_QUERY = gql`
	query anomalyAlertRules {
		alertRules(metricType: "ANOMALY") {
			id
			hiveId
			apiaryId
			enabled
		}
	}
`

const CREATE_RULE_MUTATION = gql`
	mutation createAnomalyAlertRule($rule: AlertRuleInput!) {
		createAlertRule(rule: $rule) {
			id
		}
	}
`

const DELETE_RULE_MUTATION = gql`
	mutation deleteAnomalyAlertRule($id: ID!) {
		deleteAlertRule(id: $id)
	}
`

type WeightAnomaliesProps = {
	anomalies: ExplainedAnomaly[]
	hiveNames: Record<string, string>
	selectedApiaryId?: string | null
	onChange: () => void
}

export default function WeightAnomalies({
	anomalies,
	hiveNames,
	selectedApiaryId,
	onChange,
}: WeightAnomaliesProps) {
	const [setFeedback, { error: feedbackError }] = useMutation(FEEDBACK_MUTATION)
	const kgLabel = t('kg', 'Shortest label for the unit of weight in kilograms')
	const kindLabels = {
		SUDDEN_LOSS: t('Sudden weight loss'),
		GRADUAL_LOSS: t('Gradual weight loss'),
		GAIN: t('Unusual weight gain'),
		TEMPORARY: t('Temporary weight change'),
	}
	const feedbackLabels = {
		SWARM: t('Swarm'),
		ROBBING: t('Robbing'),
		MY_WORK: t('It was my work'),
		SENSOR: t('Sensor problem'),
		NORMAL: t('Nothing special'),
		OTHER: t('Other'),
	}
	const whatHappenedLabel = t('What happened?')

	const onFeedback = async (id: string, value: string) => {
		await setFeedback({ id, feedback: value || null })
		onChange()
	}

	return (
		<section className={styles.panel}>
			<div className={styles.header}>
				<h4>
					<T>Unusual weight changes</T>
				</h4>
				<NotifySwitch selectedApiaryId={selectedApiaryId} />
			</div>
			<ErrorMsg error={feedbackError || null} />

			{anomalies.length === 0 ? (
				<p className={styles.hint}>
					<T>
						Nothing unusual found. A new hive needs one to two weeks of weight
						readings before changes can be recognized.
					</T>
				</p>
			) : (
				<ul className={styles.list}>
					{anomalies.slice(0, MAX_VISIBLE).map((anomaly) => (
						<li
							key={anomaly.id}
							className={needsAttention(anomaly) ? styles.attention : ''}
						>
							<div>
								<strong>{hiveNames[anomaly.hiveId] || anomaly.hiveId}</strong>{' '}
								{kindLabels[anomaly.kind]}{' '}
								<strong>
									{anomaly.changeValue > 0 ? '+' : '−'}
									{Math.abs(anomaly.changeValue).toFixed(1)} {kgLabel}
								</strong>
								<div className={styles.hint}>
									{formatDateTimeByLocale(new Date(anomaly.startedAt), {
										dateStyle: 'medium',
										timeStyle: 'short',
									})}
									{anomaly.log && (
										<>
											{' • '}
											<T>In the hive log</T>: {anomaly.log.title}
										</>
									)}
								</div>
							</div>
							<select
								aria-label={whatHappenedLabel}
								value={anomaly.feedback || ''}
								onChange={(e) =>
									onFeedback(anomaly.id, (e.target as HTMLSelectElement).value)
								}
							>
								<option value="">{whatHappenedLabel}</option>
								{Object.entries(feedbackLabels).map(([value, label]) => (
									<option key={value} value={value}>
										{label}
									</option>
								))}
							</select>
						</li>
					))}
				</ul>
			)}
		</section>
	)
}

function NotifySwitch({
	selectedApiaryId,
}: {
	selectedApiaryId?: string | null
}) {
	const { data, reexecuteQuery } = useQuery(ANOMALY_RULES_QUERY)
	const [createRule, { error: createError }] = useMutation(CREATE_RULE_MUTATION)
	const [deleteRule, { error: deleteError }] = useMutation(DELETE_RULE_MUTATION)

	if (!data?.alertRules) return null
	const apiaryId = selectedApiaryId || null
	const rules = data.alertRules.filter(
		(rule) =>
			rule.enabled && !rule.hiveId && (rule.apiaryId || null) === apiaryId
	)

	const onToggle = async () => {
		if (rules.length > 0) {
			for (const rule of rules) await deleteRule({ id: rule.id })
		} else {
			await createRule({
				rule: {
					hiveId: null,
					apiaryId,
					metricType: 'ANOMALY',
					conditionType: 'DETECTED',
					// Required by the API, but not used by anomaly rules
					thresholdValue: 0,
					durationMinutes: 60,
					enabled: true,
				},
			})
		}
		reexecuteQuery({ requestPolicy: 'network-only' })
	}

	return (
		<div>
			<label className={styles.notify}>
				<input type="checkbox" checked={rules.length > 0} onChange={onToggle} />
				🔔 <T>Notify me about unexplained weight loss</T>
			</label>
			<ErrorMsg error={createError || deleteError || null} />
		</div>
	)
}

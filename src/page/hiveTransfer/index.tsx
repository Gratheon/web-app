import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { gql, useMutation, useQuery } from '@/api'
import metrics from '@/metrics'
import { apiaryTypes } from '@/models/apiary'
import Button from '@/shared/button'
import DateFormat from '@/shared/dateFormat'
import Input from '@/shared/input'
import inputStyles from '@/shared/input/styles.module.less'
import Loader from '@/shared/loader'
import ErrorMsg from '@/shared/messageError'
import MessageSuccess from '@/shared/messageSuccess'
import PagePaddedCentered from '@/shared/pagePaddedCentered'
import Card from '@/shared/pagePaddedCentered/card'
import T from '@/shared/translate'

import { HiveTransferError } from './api'
import styles from './styles.module.less'

const NEW_APIARY = 'new'

const HIVE_TRANSFER_PREVIEW_QUERY = gql`
	query hiveTransferPreview($token: String!) {
		hiveTransferPreview(token: $token) {
			scope
			hiveNumber
			queenName
			boxCount
			inspectionCount
			expiresAt
			isOwn
		}
		apiaries {
			id
			name
		}
	}
`

const ADD_APIARY_MUTATION = gql`
	mutation addApiaryForTransfer($apiary: ApiaryInput!) {
		addApiary(apiary: $apiary) {
			id
		}
	}
`

const ACCEPT_HIVE_TRANSFER_MUTATION = gql`
	mutation acceptHiveTransfer($token: String!, $apiaryId: ID!) {
		acceptHiveTransfer(token: $token, apiaryId: $apiaryId) {
			id
		}
	}
`

const DECLINE_HIVE_TRANSFER_MUTATION = gql`
	mutation declineHiveTransfer($token: String!) {
		declineHiveTransfer(token: $token)
	}
`

export default function HiveTransferPage() {
	const { token } = useParams()
	const navigate = useNavigate()
	const { data, loading, error, degradedService, reexecuteQuery } = useQuery(
		HIVE_TRANSFER_PREVIEW_QUERY,
		{ variables: { token } }
	)
	const [addApiary] = useMutation(ADD_APIARY_MUTATION)
	const [accept] = useMutation(ACCEPT_HIVE_TRANSFER_MUTATION)
	const [decline] = useMutation(DECLINE_HIVE_TRANSFER_MUTATION)

	const [selectedApiaryId, setSelectedApiaryId] = useState<string | null>(null)
	const [apiaryName, setApiaryName] = useState('')
	const [saving, setSaving] = useState(false)
	const [declined, setDeclined] = useState(false)
	const [failure, setFailure] = useState<any>(null)

	if (loading && !data) return <Loader />

	const preview = data?.hiveTransferPreview
	const isColony = preview?.scope === 'COLONY'
	const apiaries = data?.apiaries || []
	const apiaryId = selectedApiaryId ?? apiaries[0]?.id ?? NEW_APIARY

	async function acceptIntoApiary() {
		let targetId = apiaryId
		if (targetId === NEW_APIARY) {
			const created = await addApiary({
				apiary: {
					name: apiaryName.trim(),
					type: apiaryTypes.STATIC,
					lat: '0',
					lng: '0',
				},
			})
			targetId = created.data?.addApiary?.id
			if (!targetId) return setFailure(created.error || {})

			metrics.trackApiaryCreated()
			// Acceptance may fail, then the retry must reuse this apiary
			setSelectedApiaryId(targetId)
			reexecuteQuery({ requestPolicy: 'network-only' })
		}

		const accepted = await accept({ token, apiaryId: targetId })
		if (accepted.error) return setFailure(accepted.error)

		const hiveId = accepted.data?.acceptHiveTransfer?.id
		navigate(
			hiveId
				? `/apiaries/${targetId}/hives/${hiveId}`
				: `/apiaries/${targetId}`,
			{ replace: true }
		)
	}

	async function onAccept(event) {
		event.preventDefault()
		setSaving(true)
		setFailure(null)
		await acceptIntoApiary()
		setSaving(false)
	}

	async function onDecline() {
		setSaving(true)
		setFailure(null)
		const result = await decline({ token })
		if (result.error) {
			setFailure(result.error)
		} else {
			setDeclined(true)
		}
		setSaving(false)
	}

	let content
	if (declined) {
		content = (
			<MessageSuccess
				title={<T>Invitation declined</T>}
				message={<T>The hive stays with its owner.</T>}
			/>
		)
	} else if (error || degradedService) {
		content = <ErrorMsg error={<T>Something went wrong. Try again later.</T>} />
	} else if (!preview) {
		content = (
			<MessageSuccess
				isWarning
				title={<T>This invitation has expired or was already used.</T>}
				message={<T>Ask the owner of the hive to send a new one.</T>}
			/>
		)
	} else if (preview.isOwn) {
		content = (
			<MessageSuccess
				isWarning
				title={<T>This is your own invitation</T>}
				message={
					<T>
						The new owner has to open this link from their account. You can
						cancel the transfer on the account page.
					</T>
				}
			/>
		)
	} else {
		content = (
			<Card>
				<p>
					{isColony ? (
						<T>
							You are offered a bee colony with its history, but without the
							hive. After acceptance we will create a new hive for it in your
							apiary.
						</T>
					) : (
						<T>
							You are offered a beehive with its history. After acceptance you
							become its owner.
						</T>
					)}
				</p>
				<dl className={styles.facts}>
					{preview.hiveNumber && (
						<>
							<dt>
								<T>Hive number</T>
							</dt>
							<dd>{preview.hiveNumber}</dd>
						</>
					)}
					{preview.queenName && (
						<>
							<dt>
								<T>Queen</T>
							</dt>
							<dd>{preview.queenName}</dd>
						</>
					)}
					{!isColony && (
						<>
							<dt>
								<T>Hive sections</T>
							</dt>
							<dd>{preview.boxCount}</dd>
						</>
					)}
					<dt>
						<T>Inspections</T>
					</dt>
					<dd>{preview.inspectionCount}</dd>
					<dt>
						<T>Valid until</T>
					</dt>
					<dd>
						<DateFormat datetime={preview.expiresAt} />
					</dd>
				</dl>

				<form onSubmit={onAccept}>
					{apiaries.length > 0 && (
						<>
							<label className={inputStyles.label} htmlFor="apiaryId">
								<T>Apiary for the hive</T>
							</label>
							<select
								id="apiaryId"
								className={inputStyles.input}
								value={apiaryId}
								onChange={(e: any) => setSelectedApiaryId(e.target.value)}
							>
								{apiaries.map((apiary) => (
									<option key={apiary.id} value={apiary.id}>
										{apiary.name}
									</option>
								))}
								<option value={NEW_APIARY}>
									<T>New apiary</T>
								</option>
							</select>
						</>
					)}
					{apiaryId === NEW_APIARY && (
						<div className={styles.newApiary}>
							<Input
								label={<T>Name of the new apiary</T>}
								name="apiaryName"
								required
								value={apiaryName}
								onInput={(e) =>
									setApiaryName((e.target as HTMLInputElement).value)
								}
							/>
						</div>
					)}
					<div className={styles.actions}>
						<Button type="submit" color="green" loading={saving}>
							{isColony ? <T>Accept colony</T> : <T>Accept hive</T>}
						</Button>
						<Button onClick={onDecline} disabled={saving}>
							<T>Decline</T>
						</Button>
					</div>
				</form>
			</Card>
		)
	}

	return (
		<PagePaddedCentered>
			<h2>
				<T>Hive transfer</T>
			</h2>
			{failure && <ErrorMsg error={<HiveTransferError error={failure} />} />}
			{content}
		</PagePaddedCentered>
	)
}

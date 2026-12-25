import { useState } from 'react'

import { gql, useMutation, useQuery } from '@/api'
import {
	CANCEL_HIVE_TRANSFER_MUTATION,
	HIVE_TRANSFERS_QUERY,
	HiveTransferError,
	type HiveTransfer,
} from '@/page/hiveTransfer/api'
import Button from '@/shared/button'
import DateFormat from '@/shared/dateFormat'
import Input from '@/shared/input'
import Loader from '@/shared/loader'
import MessageError from '@/shared/messageError'
import Modal from '@/shared/modal'
import modalStyles from '@/shared/modal/styles.module.less'
import T from '@/shared/translate'

const CREATE_HIVE_TRANSFER_MUTATION = gql`
	mutation createHiveTransfer($hiveId: ID!, $recipientEmail: String!) {
		createHiveTransfer(hiveId: $hiveId, recipientEmail: $recipientEmail) {
			id
		}
	}
`

export default function TransferHiveModal({
	hiveId,
	onClose,
}: {
	hiveId: string
	onClose: () => void
}) {
	const [email, setEmail] = useState('')
	const { data, loading, reexecuteQuery } = useQuery(HIVE_TRANSFERS_QUERY)
	const [create, creation] = useMutation(CREATE_HIVE_TRANSFER_MUTATION)
	const [cancel, cancellation] = useMutation(CANCEL_HIVE_TRANSFER_MUTATION)
	const [saving, setSaving] = useState(false)

	const pending = data?.hiveTransfers?.find(
		(transfer: HiveTransfer) =>
			String(transfer.hiveId) === String(hiveId) &&
			transfer.status === 'PENDING'
	)
	const error = creation.error || cancellation.error

	async function run(mutate: () => Promise<unknown>) {
		setSaving(true)
		await mutate()
		reexecuteQuery({ requestPolicy: 'network-only' })
		setSaving(false)
	}

	async function onSubmit(event) {
		event.preventDefault()
		await run(() => create({ hiveId, recipientEmail: email.trim() }))
	}

	return (
		<Modal title={<T>Transfer hive</T>} onClose={onClose}>
			<div>
				{error && <MessageError error={<HiveTransferError error={error} />} />}

				{loading && !data ? (
					<Loader />
				) : pending ? (
					<div>
						<p>
							<T>Invitation is sent to</T>{' '}
							<strong>{pending.recipientEmail}</strong>
						</p>
						<p>
							<T>The hive stays yours until the invitation is accepted.</T>{' '}
							<T>Valid until</T> <DateFormat datetime={pending.expiresAt} />
						</p>
						<div className={modalStyles.centeredButtonContainer}>
							<Button
								color="red"
								loading={saving}
								onClick={() => run(() => cancel({ id: pending.id }))}
							>
								<T>Cancel transfer</T>
							</Button>
						</div>
					</div>
				) : (
					<form onSubmit={onSubmit}>
						<p>
							<T>
								The new owner gets the hive with its inspections, photos,
								treatments, queens and log. We will email an invitation, valid
								for 14 days. An account is not required beforehand.
							</T>
						</p>
						<p>
							<T>
								After acceptance the hive disappears from your account and its
								sensors are disconnected. This cannot be undone.
							</T>
						</p>
						<Input
							label={<T>Email of the new owner</T>}
							type="email"
							name="recipientEmail"
							required
							value={email}
							onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
						/>
						<div className={modalStyles.centeredButtonContainer}>
							<Button type="submit" color="green" loading={saving}>
								<T>Send invitation</T>
							</Button>
						</div>
					</form>
				)}
			</div>
		</Modal>
	)
}

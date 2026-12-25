import { useState } from 'react'

import { gql, useMutation, useQuery } from '@/api'
import {
	CANCEL_HIVE_TRANSFER_MUTATION,
	HIVE_TRANSFERS_QUERY,
	HiveTransferError,
	type HiveTransfer,
	type HiveTransferScope,
} from '@/page/hiveTransfer/api'
import Button from '@/shared/button'
import DateFormat from '@/shared/dateFormat'
import Input from '@/shared/input'
import Loader from '@/shared/loader'
import MessageError from '@/shared/messageError'
import Modal from '@/shared/modal'
import modalStyles from '@/shared/modal/styles.module.less'
import T from '@/shared/translate'

import radioStyles from './SplitHiveModal.module.less'

const CREATE_HIVE_TRANSFER_MUTATION = gql`
	mutation createHiveTransfer(
		$hiveId: ID!
		$recipientEmail: String!
		$scope: HiveTransferScope
	) {
		createHiveTransfer(
			hiveId: $hiveId
			recipientEmail: $recipientEmail
			scope: $scope
		) {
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
	const [scope, setScope] = useState<HiveTransferScope>('HIVE')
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
		await run(() => create({ hiveId, recipientEmail: email.trim(), scope }))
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
							{pending.scope === 'COLONY' ? (
								<T>The colony stays yours until the invitation is accepted.</T>
							) : (
								<T>The hive stays yours until the invitation is accepted.</T>
							)}{' '}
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
						<div className={radioStyles.radioGroup}>
							<label className={radioStyles.radioLabel}>
								<input
									type="radio"
									name="scope"
									value="HIVE"
									checked={scope === 'HIVE'}
									onChange={() => setScope('HIVE')}
								/>
								<T>Whole hive</T>
							</label>
							<label className={radioStyles.radioLabel}>
								<input
									type="radio"
									name="scope"
									value="COLONY"
									checked={scope === 'COLONY'}
									onChange={() => setScope('COLONY')}
								/>
								<T>Only the bee colony, without the hive</T>
							</label>
						</div>
						{scope === 'COLONY' ? (
							<>
								<p>
									<T>
										The new owner gets the queen with her treatments, and copies
										of inspections, their photos and the hive log. We will email
										an invitation, valid for 14 days. An account is not required
										beforehand.
									</T>
								</p>
								<p>
									<T>
										After acceptance the queen and her treatments disappear from
										your account. The empty hive stays with its frames, sensors,
										harvests and history. This cannot be undone.
									</T>
								</p>
							</>
						) : (
							<>
								<p>
									<T>
										The new owner gets the hive with its inspections, photos,
										treatments, queens and log. We will email an invitation,
										valid for 14 days. An account is not required beforehand.
									</T>
								</p>
								<p>
									<T>
										After acceptance the hive disappears from your account and
										its sensors are disconnected. This cannot be undone.
									</T>
								</p>
							</>
						)}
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

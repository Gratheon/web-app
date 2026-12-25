import { useEffect } from 'react'

import { useMutation, useQuery } from '@/api'
import { removeCachedFamiliesOfHives } from '@/models/family'
import { removeCachedHives } from '@/models/hive'
import {
	CANCEL_HIVE_TRANSFER_MUTATION,
	HIVE_TRANSFERS_QUERY,
	HiveTransferError,
	type HiveTransfer,
} from '@/page/hiveTransfer/api'
import Button from '@/shared/button'
import DateFormat from '@/shared/dateFormat'
import ErrorMsg from '@/shared/messageError'
import Card from '@/shared/pagePaddedCentered/card'
import T from '@/shared/translate'

import styles from './styles.module.less'

function TransferStatus({ transfer }: { transfer: HiveTransfer }) {
	switch (transfer.status) {
		case 'PENDING':
			return (
				<>
					<T>Waiting for acceptance until</T>{' '}
					<DateFormat datetime={transfer.expiresAt} />
				</>
			)
		case 'ACCEPTED':
			return (
				<>
					<T ctx="status of a beehive that was given to another person">
						Transferred
					</T>{' '}
					<DateFormat datetime={transfer.acceptedAt || transfer.createdAt} />
				</>
			)
		case 'DECLINED':
			return <T ctx="status of an invitation">Declined</T>
		case 'CANCELLED':
			return <T ctx="status of an invitation">Cancelled</T>
		default:
			return <T ctx="status of an invitation">Expired</T>
	}
}

export default function HiveTransfers() {
	const { data, reexecuteQuery } = useQuery(HIVE_TRANSFERS_QUERY)
	const [cancel, { error }] = useMutation(CANCEL_HIVE_TRANSFER_MUTATION)
	const transfers: HiveTransfer[] = data?.hiveTransfers || []

	useEffect(() => {
		// The hive page prefers the local copy and would keep showing a hive or a queen that has a new owner.
		// An emptied hive is loaded again when it is opened, together with its present queens.
		const accepted = transfers.filter(
			(transfer) => transfer.status === 'ACCEPTED'
		)
		if (accepted.length > 0) {
			const hiveIds = accepted.map((transfer) => +transfer.hiveId)
			removeCachedFamiliesOfHives(hiveIds)
			removeCachedHives(hiveIds)
		}
	}, [data])

	if (transfers.length === 0) return null

	return (
		<Card>
			<h3>
				<T>Hive transfers</T>
			</h3>
			{error && <ErrorMsg error={<HiveTransferError error={error} />} />}
			<ul className={styles.list}>
				{transfers.map((transfer) => (
					<li key={transfer.id}>
						<div>
							<strong>
								{transfer.scope === 'COLONY' ? (
									<T>Colony from hive</T>
								) : (
									<T>Hive</T>
								)}{' '}
								{transfer.hiveNumber ? `#${transfer.hiveNumber}` : ''}
							</strong>{' '}
							→ {transfer.recipientEmail}
							<div className={styles.status}>
								<TransferStatus transfer={transfer} />
							</div>
						</div>
						{transfer.status === 'PENDING' && (
							<Button
								onClick={async () => {
									await cancel({ id: transfer.id })
									reexecuteQuery({ requestPolicy: 'network-only' })
								}}
							>
								<T>Cancel transfer</T>
							</Button>
						)}
					</li>
				))}
			</ul>
		</Card>
	)
}

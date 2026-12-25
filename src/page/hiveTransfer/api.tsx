import { gql } from '@/api'
import T from '@/shared/translate'

/** COLONY: only the bees, the emptied hive stays with the sender */
export type HiveTransferScope = 'HIVE' | 'COLONY'

export type HiveTransfer = {
	id: string
	scope: HiveTransferScope
	hiveId: string
	hiveNumber?: number | null
	recipientEmail: string
	status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED'
	expiresAt: string
	createdAt: string
	acceptedAt?: string | null
}

export const HIVE_TRANSFERS_QUERY = gql`
	query hiveTransfers {
		hiveTransfers {
			id
			scope
			hiveId
			hiveNumber
			recipientEmail
			status
			expiresAt
			createdAt
			acceptedAt
		}
	}
`

export const CANCEL_HIVE_TRANSFER_MUTATION = gql`
	mutation cancelHiveTransfer($id: ID!) {
		cancelHiveTransfer(id: $id)
	}
`

/** Explains a refused transfer in the user's language. */
export function HiveTransferError({ error }: { error: any }) {
	const message = String(error?.graphQLErrors?.[0]?.message || '')

	if (message.includes('hive limit reached')) {
		return (
			<T>
				Your plan does not allow more hives. Upgrade the plan or remove a hive,
				then open the invitation again.
			</T>
		)
	}
	if (message.includes('expired or already used')) {
		return <T>This invitation has expired or was already used.</T>
	}
	if (message.includes('already has a pending transfer')) {
		return <T>This hive is already waiting for a new owner.</T>
	}
	if (message.includes('hive has no queen')) {
		return (
			<T>
				This hive has no queen, so there is no colony to transfer. Add a queen
				or transfer the whole hive.
			</T>
		)
	}
	if (message.includes('too many transfers')) {
		return <T>Too many invitations today. Try again tomorrow.</T>
	}
	if (message.includes('could not send the invitation')) {
		return <T>We could not send the invitation. Try again later.</T>
	}
	if (message.includes('invalid email')) {
		return <T>Check the email address.</T>
	}
	if (message.includes('already own this hive')) {
		return <T>You already own this hive.</T>
	}
	return <T>Something went wrong. Try again later.</T>
}

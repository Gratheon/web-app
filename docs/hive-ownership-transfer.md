# Hive ownership transfer

GitHub issue: [Gratheon/web-app#167](https://github.com/Gratheon/web-app/issues/167).

Stage 1 (whole hive) is implemented. Stage 2 (colony only) is planned, see the end of the document.

## Flow

1. The owner enters an email in the hive menu. `swarm-api` stores a pending transfer and `user-cycle` sends the invitation.
2. The recipient opens `/hive-transfer/:token`, logs in or registers, and picks or creates an apiary.
3. `swarm-api` changes the owner of the hive in one transaction. Photos are handed over by `image-splitter` right after it.
4. The previous owner gets an email and keeps only a record in "Hive transfers" on the account page.

A transfer is `PENDING`, `ACCEPTED`, `DECLINED`, `CANCELLED` or `EXPIRED` (14 days). A hive has at most one pending transfer.

## Decisions

- **The link is the proof.** Emails are not verified on registration, so comparing the account email with the invited one would prove nothing. Any logged-in user with the link can accept, except the sender. Only a hash of the token is stored.
- **Account existence is not revealed.** The sender sees the same answer for registered and unknown emails.
- **The sender keeps no copy.** Only the transfer record remains.
- **The latest state is transferred**, including changes made after the invitation.
- **The plan limit of the recipient is checked on acceptance.** The invitation stays valid if it fails.
- **Collapsed and merged hives are not transferred.**

## What happens to the data

| Data | Result |
| --- | --- |
| Hive, boxes, frames, queens, moves, inspections, treatments, harvests, hive log | New owner |
| Custom box systems used by the hive | Copied to the new owner, an equal copy is reused |
| Placement on the apiary map | Removed |
| Devices | Stay with the sender, detached from the hive |
| Photos and AI detections (`image-splitter`) | New owner |
| Telemetry | Follows the hive: `telemetry-api` checks the hive owner in `swarm-api` |
| Alert rules and channels, entrance video, warehouse, billing | Stay with the sender |

Photos are not moved in S3. `files.user_id` is the current owner and `files.storage_user_id` is the folder of the uploader. If `image-splitter` is unavailable, `swarm-api` retries every minute.

## Calls between services

`swarm-api` calls `POST /internal/{action}` with a JWT signed by the shared key. It lives one minute, is bound to the service and action, and has no `user_id`, so it cannot be used as a session.

| Service | Action |
| --- | --- |
| `user-cycle` | `hive-transfer-invitation`, `hive-transfer-accepted` |
| `image-splitter` | `transfer-hive-media` |

## Code

- `swarm-api`: `graph/model/hive_transfer.go`, `graph/hive_transfer_resolvers.go`, `graph/service_client.go`
- `user-cycle`: `src/internal-api.ts`, `emails/hive-transfer.*`
- `image-splitter`: `src/internal-api.ts`, `src/models/hiveTransfer.ts`
- `web-app`: `src/page/hiveTransfer`, `src/page/hiveEdit/TransferHiveModal.tsx`, `src/page/accountEdit/hiveTransfers`

## Stage 2: colony only

The recipient gets a new hive with the queen, treatments and moves of the colony, and copies of inspections and the hive log. The emptied hive with its history stays with the sender.

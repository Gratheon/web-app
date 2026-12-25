# Hive ownership transfer

GitHub issue: [Gratheon/web-app#167](https://github.com/Gratheon/web-app/issues/167).

The owner can transfer the whole hive (`HIVE`) or only the bees (`COLONY`). Both are implemented.

## Flow

1. The owner opens the hive menu, chooses the whole hive or only the colony, and enters an email. `swarm-api` stores a pending transfer and `user-cycle` sends the invitation.
2. The recipient opens `/hive-transfer/:token`, logs in or registers, and picks or creates an apiary.
3. `swarm-api` moves the hive or the colony in one transaction. Photos are handed over or copied by `image-splitter` right after it.
4. The previous owner gets an email and sees a record in "Hive transfers" on the account page.

A transfer is `PENDING`, `ACCEPTED`, `DECLINED`, `CANCELLED` or `EXPIRED` (14 days). A hive has at most one pending transfer, of either kind.

## Decisions

- **The link is the proof.** Emails are not verified on registration, so comparing the account email with the invited one would prove nothing. Any logged-in user with the link can accept, except the sender. Only a hash of the token is stored.
- **Account existence is not revealed.** The sender sees the same answer for registered and unknown emails.
- **The sender of a whole hive keeps no copy.** Only the transfer record remains.
- **The latest state is transferred**, including changes made after the invitation.
- **The plan limit of the recipient is checked on acceptance.** The invitation stays valid if it fails.
- **Collapsed and merged hives are not transferred.**
- **A colony is its queens.** A hive without an active queen can only be transferred as a whole. If the queen leaves the hive after the invitation, the link does not work until the hive has a queen again.

## Whole hive: what happens to the data

| Data | Result |
| --- | --- |
| Hive, boxes, frames, queens, moves, inspections, treatments, harvests, hive log | New owner |
| Custom box systems used by the hive | Copied to the new owner, an equal copy is reused |
| Placement on the apiary map | Removed |
| Devices | Stay with the sender, detached from the hive |
| Photos and AI detections (`image-splitter`) | New owner. Photos of an inspection follow the inspection, others follow the frame |
| Telemetry | Follows the hive: `telemetry-api` checks the hive owner in `swarm-api` |
| Alert rules and channels, entrance video, warehouse, billing | Stay with the sender |

## Colony only: what happens to the data

| Data | Result |
| --- | --- |
| Active queens, their treatments and moves | New hive of the recipient. Treatments made in other hives of the sender are also shown there |
| Inspections | Copied with their dates |
| Hive log | Copied with its dates, deleted entries are skipped |
| Photos of past inspections with AI detections | Copied, see below |
| Current frame photos, box photos, AI advice | Stay with the sender |
| Hive, boxes, frames, harvests, removed queens and their treatments, placement, devices, telemetry, alerts, video | Stay with the sender |

The recipient gets a hive with the default layout of web-app: one deep section with 10 frames, a roof and a bottom, in the default box system of the recipient. It has the next free number. The layout of the sender is not copied, because the hive body is not handed over.

Both hives get an `OWNERSHIP_TRANSFERRED` log entry. Log entries with the key `inspection:<id>` are pointed to the copied inspections, otherwise web-app would log every copied inspection again with today's date.

The emptied hive can be used or transferred further.

## Photos

Photos are not moved in S3. `files.user_id` is the current owner and `files.storage_user_id` is the folder of the uploader. If `image-splitter` is unavailable, `swarm-api` retries every minute.

A photo has exactly one owner, so copied inspections get their own rows: `files`, thumbnails and detections are duplicated, the S3 object is shared. Rejected alternatives:

- **No photos in copies.** The recipient would lose the most useful part of the history.
- **Several owners of one photo.** Every query filters by one `user_id`, and a later transfer by one side would affect the other.
- **Copies of S3 objects.** They cost storage and time, and give nothing while objects are never deleted.

Consequence: `image-splitter` must not delete an S3 object while other `files` rows have the same storage folder and hash. It does not delete uploaded objects today.

Copying skips inspections that already have photos of the new owner and takes a lock per hive, so retries and overlapping calls do not create duplicates.

## Calls between services

`swarm-api` calls `POST /internal/{action}` with a JWT signed by the shared key. It lives one minute, is bound to the service and action, and has no `user_id`, so it cannot be used as a session.

| Service | Action |
| --- | --- |
| `user-cycle` | `hive-transfer-invitation`, `hive-transfer-accepted` |
| `image-splitter` | `transfer-hive-media` for a hive, `copy-inspection-media` for a colony |

## Code

- `swarm-api`: `graph/model/hive_transfer.go`, `graph/model/hive_transfer_colony.go`, `graph/hive_transfer_resolvers.go`, `graph/service_client.go`
- `user-cycle`: `src/internal-api.ts`, `emails/hive-transfer.*`
- `image-splitter`: `src/internal-api.ts`, `src/models/hiveTransfer.ts`
- `web-app`: `src/page/hiveTransfer`, `src/page/hiveEdit/TransferHiveModal.tsx`, `src/page/accountEdit/hiveTransfers`

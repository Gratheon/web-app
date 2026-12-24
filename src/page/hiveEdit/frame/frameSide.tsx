import React from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { gql, useMutation, useQuery } from '../../../api'
import { getFrameSide } from '../../../models/frameSide.ts'
import {
	clearCachedPhoto,
	getFrameSideFile,
	updateFrameSideFile,
} from '../../../models/frameSideFile.ts'
import { getFile } from '../../../models/files.ts'
import { getFileResizes } from '../../../models/fileResize.ts'

import Loading from '../../../shared/loader'
import ErrorMessage from '../../../shared/messageError'

import UploadFile from './uploadFile'
import FRAME_SIDE_QUERY from './_api/getFrameFileObjectsQuery.graphql.ts'
import MessageNotFound from '../../../shared/messageNotFound'
import FrameSideDrawing from './frameSideDrawing.tsx'
import metrics from '../../../metrics.tsx'
import T from '../../../shared/translate'

type FrameSideProps = {
	hiveId: string | number
	boxId?: string | number
	frameId: string | number
	frameSideId: string | number
	allowDrawing?: boolean
	saveRequestId?: number
	onCellEditsStateChange?: (state: {
		hasUnsaved: boolean
		isSaving: boolean
	}) => void
}

export default function FrameSide({
	hiveId,
	boxId,
	frameId,
	frameSideId,
	allowDrawing = true,
	saveRequestId = 0,
	onCellEditsStateChange = () => {},
}: FrameSideProps) {
	if (!frameId || !frameSideId) {
		return
	}

	// Model function getFrameSide now handles invalid IDs
	const frameSide = useLiveQuery(
		() => getFrameSide(+frameSideId),
		[frameSideId],
		null
	)

	const frameSideFile = useLiveQuery(
		function () {
			if (!frameSide) return null

			return getFrameSideFile({
				frameSideId: frameSide.id,
			})
		},
		[frameSide?.id],
		null
	)

	const file = useLiveQuery(
		function () {
			if (!frameSideFile?.fileId) return null

			return getFile(frameSideFile.fileId)
		},
		[frameSideFile?.fileId],
		null
	)

	const fileResizes = useLiveQuery(
		function () {
			if (!frameSideFile?.fileId) return []

			return getFileResizes({ file_id: +frameSideFile.fileId })
		},
		[frameSideFile?.fileId],
		[]
	)

	const {
		data: frameSideQueryData,
		loading: loadingGet,
		error: errorGet,
		degradedService,
		reexecuteQuery,
	} = useQuery(FRAME_SIDE_QUERY, { variables: { frameSideId } })

	// The photo could have been removed on another device. Offline and failed responses
	// also have no file, so only a clean backend answer may clear the local cache.
	// Runs only on a new response: right after switching sides, the data still belongs
	// to the previous side and must not clear the photo of the new one.
	React.useEffect(() => {
		if (loadingGet || errorGet || degradedService) return
		if (frameSideQueryData?.hiveFrameSideFile !== null) return

		getFrameSideFile({ frameSideId: +frameSideId })
			.then((cached) => {
				if (cached) return clearCachedPhoto(+frameSideId, +cached.fileId)
			})
			.catch((error) => {
				console.error('Failed to clear removed frame photo:', error)
			})
	}, [frameSideQueryData])

	// The last query result can still describe a removed or replaced photo
	const queryFile = frameSideQueryData?.hiveFrameSideFile?.file
	const queryFileResizes =
		(queryFile && +queryFile.id === +frameSideFile?.fileId
			? queryFile.resizes
			: null) || []
	const effectiveResizes =
		(fileResizes && fileResizes.length > 0 ? fileResizes : queryFileResizes) ||
		[]

	React.useEffect(() => {
		if (!frameSideFile?.fileId) {
			return
		}

		const isProcessing =
			!frameSideFile.isBeeDetectionComplete ||
			!frameSideFile.isCellsDetectionComplete ||
			!frameSideFile.isQueenCupsDetectionComplete ||
			!frameSideFile.isQueenDetectionComplete ||
			!frameSideFile.isVarroaDetectionComplete

		if (!isProcessing) {
			return
		}

		const intervalId = setInterval(() => {
			console.debug('[FrameSide] polling frame state from backend', {
				frameSideId,
				fileId: frameSideFile.fileId,
				flags: {
					isBeeDetectionComplete: frameSideFile.isBeeDetectionComplete,
					isCellsDetectionComplete: frameSideFile.isCellsDetectionComplete,
					isQueenCupsDetectionComplete:
						frameSideFile.isQueenCupsDetectionComplete,
					isQueenDetectionComplete: frameSideFile.isQueenDetectionComplete,
					isVarroaDetectionComplete: frameSideFile.isVarroaDetectionComplete,
				},
			})
			reexecuteQuery({ requestPolicy: 'network-only' })
		}, 5000)

		return () => clearInterval(intervalId)
	}, [
		frameSideFile?.fileId,
		frameSideFile?.isBeeDetectionComplete,
		frameSideFile?.isCellsDetectionComplete,
		frameSideFile?.isQueenCupsDetectionComplete,
		frameSideFile?.isQueenDetectionComplete,
		frameSideFile?.isVarroaDetectionComplete,
		reexecuteQuery,
		frameSideId,
	])

	if (loadingGet && !frameSideFile) {
		return <Loading />
	}

	if (!frameSide) {
		return (
			<MessageNotFound
				msg={
					<T ctx="A frame is a small beehive wooden rectangular plank with beewax comb on it">
						Frame not found
					</T>
				}
			>
				<div>
					<T ctx="A frame is a small beehive wooden rectangular plank with beewax comb on it">
						Either frame was deleted, URL is invalid or there is some error on
						our side
					</T>
				</div>
			</MessageNotFound>
		)
	}

	const [, { error: errorFrameSide }] = useMutation(gql`
		mutation updateFrameSide($cells: FrameSideCellsInput!) {
			updateFrameSide(cells: $cells)
		}
	`)

	const [linkFrameSideToFileMutation, { error: errorFile }] = useMutation(gql`
		mutation addFileToFrameSide($frameSideID: ID!, $fileID: ID!, $hiveID: ID!) {
			addFileToFrameSide(
				frameSideId: $frameSideID
				fileId: $fileID
				hiveId: $hiveID
			)
		}
	`)

	async function onUpload(data) {
		if (!data) {
			return
		}

		await linkFrameSideToFileMutation({
			frameSideID: frameSideId,
			fileID: data.id,
			hiveID: hiveId,
		})

		await updateFrameSideFile({
			id: +frameSideId,
			fileId: +data.id,
			frameSideId: +frameSideId,
			strokeHistory: [],
			detectedBees: [],
			detectedDrones: [],
			detectedCells: [],
			detectedQueenCups: [],
			detectedVarroa: [],
			counts: [],
			detectedQueenCount: 0,
			detectedWorkerBeeCount: 0,
			detectedDroneCount: 0,
			varroaCount: 0,
			// New upload starts async detection jobs, including varroa, so keep UI polling until it completes.
			isVarroaDetectionComplete: false,
		})
		metrics.trackFramePhotoUploaded()
	}

	const error = <ErrorMessage error={errorFile || errorFrameSide} />

	if (!frameSideFile || !file) {
		return (
			<div style={{ flexGrow: 10, padding: 15 }}>
				{error}
				<UploadFile onUpload={onUpload} />
			</div>
		)
	}

	if (effectiveResizes.length === 0) {
		return (
			<div style={{ flexGrow: 10, padding: 15 }}>
				{error}
				<Loading />
			</div>
		)
	}

	return (
		<FrameSideDrawing
			file={{
				...file,
				resizes: effectiveResizes,
			}}
			frameSide={frameSide}
			frameSideFile={frameSideFile}
			hiveId={hiveId}
			boxId={boxId}
			frameId={frameId}
			frameSideId={frameSideId}
			allowDrawing={allowDrawing}
			saveRequestId={saveRequestId}
			onCellEditsStateChange={onCellEditsStateChange}
		/>
	)
}

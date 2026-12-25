import { gql, useMutation, useUploadMutation } from '@/api'
import metrics from '@/metrics'
import { FileResize } from '@/models/fileResize'
import { getPhotoTimestamps, updateFile } from '@/models/files'
import { updateFrameSideFile } from '@/models/frameSideFile'

type UploadedPhoto = { id: number; url: string; resizes: any[] }

type UploadOptions = {
	/** Result of an earlier attempt, only attaches the photo to the frame side */
	uploaded?: UploadedPhoto
	onUploaded?: (photo: UploadedPhoto) => Promise<void>
}

export function useFramePhotoUpload() {
	const [uploadFile] = useUploadMutation(gql`
		mutation uploadFrameSide($file: Upload!) {
			uploadFrameSide(file: $file) {
				__typename
				id
				url
				resizes {
					__typename
					id
					url
					max_dimension_px
				}
			}
		}
	`) as [(payload: { file: File }) => Promise<any>, unknown]

	const [linkFile] = useMutation(gql`
		mutation addFileToFrameSide($frameSideId: ID!, $fileId: ID!, $hiveId: ID!) {
			addFileToFrameSide(
				frameSideId: $frameSideId
				fileId: $fileId
				hiveId: $hiveId
			)
		}
	`)

	return async function uploadFramePhoto(
		file: File,
		frameSideId: number,
		hiveId: number,
		options: UploadOptions = {}
	) {
		let uploadData = options.uploaded
		if (!uploadData) {
			const uploaded = await uploadFile({ file })
			uploadData = uploaded?.data?.uploadFrameSide
			if (uploaded?.error || !uploadData) {
				throw uploaded?.error || new Error('Upload failed')
			}
			await options.onUploaded?.({
				id: +uploadData.id,
				url: uploadData.url,
				resizes: uploadData.resizes || [],
			})
		}

		const linked = await linkFile({
			frameSideId: String(frameSideId),
			fileId: String(uploadData.id),
			hiveId: String(hiveId),
		})
		if (linked?.error) throw linked.error

		metrics.trackFramePhotoUploaded()

		try {
			await updateFile({
				id: +uploadData.id,
				url: uploadData.url,
				resizes: (uploadData.resizes || []) as [FileResize],
				...getPhotoTimestamps(file),
			})
			await updateFrameSideFile({
				id: frameSideId,
				fileId: +uploadData.id,
				frameSideId,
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
				isVarroaDetectionComplete: false,
			})
		} catch (error) {
			// The photo is already on the server: reporting a failure would make
			// the user upload a duplicate. The cache is refilled by the next query.
			console.error('Failed to cache uploaded frame photo', error)
		}
	}
}

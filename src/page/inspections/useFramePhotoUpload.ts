import { gql, useMutation, useUploadMutation } from '@/api'
import metrics from '@/metrics'
import { getPhotoTimestamps, updateFile } from '@/models/files'
import { updateFrameSideFile } from '@/models/frameSideFile'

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
		hiveId: number
	) {
		const uploaded = await uploadFile({ file })
		const uploadData = uploaded?.data?.uploadFrameSide
		if (uploaded?.error || !uploadData) {
			throw uploaded?.error || new Error('Upload failed')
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
				resizes: uploadData.resizes || [],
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

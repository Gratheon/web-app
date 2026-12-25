import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
	mutation: vi.fn(),
	deleteCells: vi.fn(),
	deleteFiles: vi.fn(),
	hasPending: vi.fn(),
	updateHive: vi.fn(),
	addHiveLog: vi.fn(),
}))

vi.mock('@/api', () => ({
	apiClient: {
		mutation: (query: string, variables: any) => ({
			toPromise: () => mocks.mutation(query, variables),
		}),
	},
}))
vi.mock('@/models/db', () => ({ db: {} }))
vi.mock('@/models/boxes', () => ({ getBoxes: async () => [{ id: 1 }] }))
vi.mock('@/models/family', () => ({ getFamilyByHive: async () => null }))
vi.mock('@/models/frames', () => ({
	getFramesByHive: async () => [{ id: 1, leftId: 11, rightId: 12 }],
}))
vi.mock('@/models/frameSide', () => ({
	collectFrameSideIDsFromFrames: () => [11, 12],
}))
vi.mock('@/models/frameSideCells', () => ({
	getHiveInspectionStats: async () => ({ broodPercent: 5 }),
	deleteCellsByFrameSideIDs: mocks.deleteCells,
}))
vi.mock('@/models/frameSideFile', () => ({
	deleteFilesByFrameSideIDs: mocks.deleteFiles,
	hasPendingCellsDetection: mocks.hasPending,
}))
vi.mock('@/models/hive', () => ({
	getHive: async () => ({ id: 7, inspectionCount: 2 }),
	updateHive: mocks.updateHive,
}))
vi.mock('@/models/hiveLog', () => ({
	addHiveLog: mocks.addHiveLog,
	hiveLogActions: { INSPECTION: 'INSPECTION' },
}))

import { completeHiveInspection } from './completeHiveInspection'

describe('completeHiveInspection', () => {
	beforeEach(() => {
		vi.useFakeTimers()
		vi.setSystemTime(new Date(2026, 5, 10, 0, 30))
		vi.resetAllMocks()
		mocks.mutation.mockImplementation(async (query: string) =>
			query.includes('addInspection')
				? { data: { addInspection: { id: '99' } } }
				: { data: { cloneFramesForInspection: true } }
		)
	})
	afterEach(() => vi.useRealTimers())

	it('archives the hive without a date when it was inspected today', async () => {
		await expect(completeHiveInspection(7, '2026-06-10')).resolves.toBe('99')

		const { inspection } = mocks.mutation.mock.calls[0][1]
		expect(inspection).not.toHaveProperty('added')
		expect(JSON.parse(inspection.data).cellStats.broodPercent).toBe(5)
		expect(mocks.mutation.mock.calls[1][1]).toEqual({
			inspectionId: '99',
			frameSideIDs: [11, 12],
		})
		expect(mocks.deleteFiles).toHaveBeenCalledWith([11, 12])
		expect(mocks.updateHive).toHaveBeenCalledWith({
			id: 7,
			inspectionCount: 3,
		})
	})

	it('marks the snapshot when photos are still being analysed', async () => {
		mocks.hasPending.mockResolvedValue(true)

		await completeHiveInspection(7, '2026-06-10')

		expect(mocks.hasPending).toHaveBeenCalledWith([11, 12])
		const { inspection } = mocks.mutation.mock.calls[0][1]
		expect(JSON.parse(inspection.data).isAnalysisPending).toBe(true)
	})

	it('sends a past date and explains when the server does not support it', async () => {
		mocks.mutation.mockResolvedValue({
			error: new Error(
				'Field "added" is not defined by type "InspectionInput".'
			),
		})

		await expect(completeHiveInspection(7, '2026-06-09')).rejects.toThrow(
			'past date'
		)
		expect(mocks.mutation.mock.calls[0][1].inspection.added).toBe(
			new Date(2026, 5, 9).toISOString()
		)
	})

	it('keeps local photos when archiving them fails', async () => {
		mocks.mutation.mockImplementation(async (query: string) =>
			query.includes('addInspection')
				? { data: { addInspection: { id: '99' } } }
				: { error: new Error('clone failed') }
		)

		await expect(completeHiveInspection(7, '2026-06-10')).rejects.toThrow(
			'clone failed'
		)
		expect(mocks.deleteFiles).not.toHaveBeenCalled()
		expect(mocks.deleteCells).not.toHaveBeenCalled()
	})
})

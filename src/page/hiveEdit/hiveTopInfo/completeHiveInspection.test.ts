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
import { toDateInputValue } from './inspectionDates'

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

	it('sends a past date that stays on the same day when it is shown', async () => {
		await expect(completeHiveInspection(7, '2026-06-09')).resolves.toBe('99')

		const { added } = mocks.mutation.mock.calls[0][1].inspection
		expect(added).toBe('2026-06-09T12:00:00.000Z')
		// swarm-api returns UTC dates in this format, without a time zone
		const returned = added.slice(0, 19).replace('T', ' ')
		expect(toDateInputValue(new Date(returned))).toBe('2026-06-09')
	})

	it('keeps local photos when the inspection is not saved', async () => {
		mocks.mutation.mockResolvedValue({ error: new Error('rejected') })

		await expect(completeHiveInspection(7, '2026-06-09')).rejects.toThrow(
			'rejected'
		)
		expect(mocks.deleteFiles).not.toHaveBeenCalled()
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

	it('saves field notes and continues an interrupted attempt without a duplicate', async () => {
		const fieldNotes = { id: 'f1' } as any
		const onCreated = vi.fn()
		await completeHiveInspection(7, '2026-06-10', { fieldNotes, onCreated })
		const { inspection } = mocks.mutation.mock.calls[0][1]
		expect(JSON.parse(inspection.data).fieldNotes).toEqual(fieldNotes)
		expect(onCreated).toHaveBeenCalledWith('99')

		mocks.mutation.mockClear()
		await expect(
			completeHiveInspection(7, '2026-06-10', { inspectionId: '99' })
		).resolves.toBe('99')
		expect(mocks.mutation).toHaveBeenCalledTimes(1)
		expect(mocks.mutation.mock.calls[0][1].inspectionId).toBe('99')
	})
})

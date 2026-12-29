import 'fake-indexeddb/auto'
import { execute, parse } from 'graphql'
import { expect, it } from 'vitest'

import { db, syncGraphqlSchemaToIndexDB } from '@/models/db'

import resolvers from './resolvers'
import { schemaObject } from './schema'

it('reads a hive with frame sides from the cache', async () => {
	syncGraphqlSchemaToIndexDB(schemaObject)
	await db['hive'].put({ id: 7, hiveNumber: 3 })
	await db['box'].put({ id: 70, hiveId: 7, position: 1, type: 'DEEP' })
	await db['frame'].put({
		id: 700,
		boxId: 70,
		position: 1,
		type: 'FOUNDATION',
		leftId: 1,
		rightId: 2,
	})

	const { data, errors } = await execute({
		schema: schemaObject,
		document: parse(`query ($id: ID!) {
			hive(id: $id) {
				hiveNumber
				inspectionCount
				boxes { id frames { id leftSide { id } rightSide { id } } }
			}
		}`),
		rootValue: resolvers,
		contextValue: { db },
		variableValues: { id: '7' },
	})

	expect(errors).toBeUndefined()
	expect(JSON.parse(JSON.stringify(data))).toEqual({
		hive: {
			hiveNumber: 3,
			inspectionCount: 0,
			boxes: [
				{
					id: '70',
					frames: [
						{ id: '700', leftSide: { id: '1' }, rightSide: { id: '2' } },
					],
				},
			],
		},
	})
})

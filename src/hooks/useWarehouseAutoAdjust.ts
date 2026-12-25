import { useEffect, useState } from 'react'

import { gql, useMutation, useQuery } from '@/api'

const WAREHOUSE_AUTO_ADJUST_QUERY = gql`
	{
		warehouseSettings {
			autoUpdateFromHives
		}
	}
`

const ADJUST_WAREHOUSE_BOX_INVENTORY_MUTATION = gql`
	mutation adjustWarehouseBoxInventory($boxId: ID!, $delta: Int!) {
		adjustWarehouseBoxInventory(boxId: $boxId, delta: $delta) {
			key
			count
		}
	}
`

const ADJUST_WAREHOUSE_FRAME_INVENTORY_MUTATION = gql`
	mutation adjustWarehouseFrameInventory(
		$boxId: ID!
		$frameType: FrameType!
		$delta: Int!
	) {
		adjustWarehouseFrameInventory(
			boxId: $boxId
			frameType: $frameType
			delta: $delta
		) {
			key
			count
		}
	}
`

const ADJUST_WAREHOUSE_FRAME_INVENTORY_BY_FRAME_MUTATION = gql`
	mutation adjustWarehouseFrameInventoryByFrame($frameId: ID!, $delta: Int!) {
		adjustWarehouseFrameInventoryByFrame(frameId: $frameId, delta: $delta) {
			key
			count
		}
	}
`

export function useWarehouseAutoAdjust() {
	const [autoUpdateFromHives, setAutoUpdateFromHives] = useState(true)

	const { data } = useQuery(WAREHOUSE_AUTO_ADJUST_QUERY)
	const [adjustWarehouseBoxInventory] = useMutation(
		ADJUST_WAREHOUSE_BOX_INVENTORY_MUTATION
	)
	const [adjustWarehouseFrameInventory] = useMutation(
		ADJUST_WAREHOUSE_FRAME_INVENTORY_MUTATION
	)
	const [adjustWarehouseFrameInventoryByFrame] = useMutation(
		ADJUST_WAREHOUSE_FRAME_INVENTORY_BY_FRAME_MUTATION
	)

	useEffect(() => {
		if (typeof data?.warehouseSettings?.autoUpdateFromHives === 'boolean') {
			setAutoUpdateFromHives(data.warehouseSettings.autoUpdateFromHives)
		}
	}, [data?.warehouseSettings?.autoUpdateFromHives])

	async function adjustWarehouseForBox(boxId: string | number, delta: number) {
		try {
			// The server finds the box system, so the count lands where the Warehouse page shows it
			const result = await adjustWarehouseBoxInventory({
				boxId: String(boxId),
				delta,
			})
			if (result?.error) console.error(result.error)
		} catch (e) {
			console.error(e)
		}
	}

	async function decreaseWarehouseForBox(boxId?: string | number | null) {
		if (!boxId || !autoUpdateFromHives) return
		await adjustWarehouseForBox(boxId, -1)
	}

	async function increaseWarehouseForBox(boxId?: string | number | null) {
		if (!boxId) return
		await adjustWarehouseForBox(boxId, 1)
	}

	async function decreaseWarehouseForFrame(
		boxId?: string | number | null,
		frameType?: string | null
	) {
		if (!boxId || !frameType) return
		if (!autoUpdateFromHives) return
		try {
			await adjustWarehouseFrameInventory({
				boxId: String(boxId),
				frameType,
				delta: -1,
			})
		} catch (e) {
			console.error(e)
		}
	}

	async function decreaseWarehouseForFrameBy(
		boxId?: string | number | null,
		frameType?: string | null,
		amount = 1
	) {
		if (!boxId || !frameType) return
		if (!autoUpdateFromHives) return
		const safeAmount = Math.max(0, Math.floor(amount))
		if (safeAmount <= 0) return
		try {
			await adjustWarehouseFrameInventory({
				boxId: String(boxId),
				frameType,
				delta: -safeAmount,
			})
		} catch (e) {
			console.error(e)
		}
	}

	async function increaseWarehouseForFrameByFrameId(
		frameId?: string | number | null
	) {
		if (!frameId) return
		try {
			await adjustWarehouseFrameInventoryByFrame({
				frameId: String(frameId),
				delta: 1,
			})
		} catch (e) {
			console.error(e)
		}
	}

	return {
		decreaseWarehouseForBox,
		increaseWarehouseForBox,
		decreaseWarehouseForFrame,
		decreaseWarehouseForFrameBy,
		increaseWarehouseForFrameByFrameId,
	}
}

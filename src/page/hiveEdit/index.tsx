import { useState, useEffect } from 'react'
import { NavLink, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'

import { useQuery } from '@/api'
import Boxes from '@/page/hiveEdit/boxes'

import HIVE_QUERY from '@/page/hiveEdit/_api/hiveQuery.graphql.ts'
import HiveEditDetails from '@/page/hiveEdit/hiveTopInfo'

import ErrorMsg from '@/shared/messageError'
import ErrorGeneral from '@/shared/messageErrorGlobal'
import { boxTypes, getBox, getBoxes } from '@/models/boxes.ts'
import { getHive, isEditable } from '@/models/hive.ts'
import { getApiary } from '@/models/apiary.ts'
import Loader from '@/shared/loader'
import { getFrames } from '@/models/frames.ts'

import Frame from '@/page/hiveEdit/frame'
import GateBox from '@/page/hiveEdit/gateBox/GateBox.tsx'
import BottomBox from '@/page/hiveEdit/bottomBox/BottomBox.tsx'
import RoofBox from '@/page/hiveEdit/roofBox'
import MessageNotFound from '@/shared/messageNotFound'
import BreadCrumbs from '@/shared/breadcrumbs'
import T from '@/shared/translate'
import MessageSuccess from '@/shared/messageSuccess'
import HiveIcon from '@/icons/hive.tsx'
import HiveButtons from '@/page/hiveEdit/boxes/hiveButtons.tsx'
import HiveWeightGraph from '@/page/hiveEdit/hiveWeightGraph'
import HiveLogs from '@/page/hiveEdit/logs'
import { syncHiveLineageLogs } from '@/models/hiveLog'

import styles from '@/page/hiveEdit/styles.module.less'
import Treatments from '@/page/hiveEdit/treatments'
import { getFamilyByHive } from '@/models/family.ts'
import { Tab } from '@/shared/tab'
import { TabBar } from '@/shared/tab'
import InspectionList from '../inspectionList'
import FrameTypeActions, {
	FrameRangeHint,
} from '@/page/hiveEdit/frameTypeActions'
import { HarvestButton, HarvestModal } from '@/page/hiveEdit/harvest'
import { getHarvestScope } from '@/page/hiveEdit/harvest/scope'
import Button from '@/shared/button'
import DeleteIcon from '@/icons/deleteIcon'
import { useFrameSelection } from '@/page/hiveEdit/useFrameSelection'
import { consumeHiveCreatedCelebrationPending } from '@/shared/welcomeFlow'

export default function HiveEditForm() {
	const location = useLocation()
	const { state } = location
	const [displayMode, setDisplayMode] = useState('list')
	const [topNotice, setTopNotice] = useState(null)
	let [mapTab, setMapTab] = useState('structure')
	const [openFrameRemoveDialogSignal, setOpenFrameRemoveDialogSignal] =
		useState(0)
	const [openBoxRemoveDialogSignal, setOpenBoxRemoveDialogSignal] = useState(0)
	const [isHarvestOpen, setHarvestOpen] = useState(false)

	let { apiaryId, hiveId, boxId, frameId, frameSideId } = useParams()
	const [celebrateHiveCreated] = useState(() =>
		state?.title === 'Hive added successfully'
			? consumeHiveCreatedCelebrationPending(apiaryId, hiveId)
			: false
	)
	let [error, onError] = useState(null)
	const navigate = useNavigate()
	const { boxFrames, selectedFrames, selectRangeTo, shiftFocus, clearRange } =
		useFrameSelection(boxId, frameId)
	const hasFrameRange = selectedFrames.length > 1

	useEffect(() => {
		const isTypingTarget = (target) => {
			if (!target) return false
			const tagName = String(target.tagName || '').toLowerCase()
			return (
				target.isContentEditable ||
				tagName === 'input' ||
				tagName === 'textarea' ||
				tagName === 'select'
			)
		}

		const isModalTarget = (target) => {
			if (!target || typeof target.closest !== 'function') return false
			return Boolean(
				target.closest('[class*="modalOverlay"], [class*="modalContent"]')
			)
		}

		const onKeyDown = (event: KeyboardEvent) => {
			if (event.defaultPrevented) return
			if (event.altKey) return
			if (event.repeat) return
			if (isTypingTarget(event.target)) return
			if (isModalTarget(event.target)) return

			const key = event.key
			const isNavigationModifier = event.ctrlKey || event.metaKey

			if (isNavigationModifier && key.toLowerCase() === 'a') {
				if (!apiaryId) return
				event.preventDefault()
				navigate(`/apiaries/${apiaryId}`, { replace: true })
				return
			}

			if (isNavigationModifier && key.toLowerCase() === 'h') {
				event.preventDefault()
				navigate('/apiaries', { replace: true })
				return
			}

			if (event.ctrlKey || event.metaKey) return
			if (mapTab !== 'structure') return

			if (key === 'Backspace') {
				event.preventDefault()
				if (boxId) {
					setOpenBoxRemoveDialogSignal((v) => v + 1)
				}
				return
			}

			if (key === 'Delete' || key === 'Del') {
				event.preventDefault()
				if (frameId) {
					setOpenFrameRemoveDialogSignal((v) => v + 1)
				}
				return
			}

			if (key === 'Escape' && hasFrameRange) {
				event.preventDefault()
				clearRange()
				return
			}

			if (!apiaryId || !hiveId) return

			if (key === 'ArrowUp' || key === 'ArrowDown') {
				event.preventDefault()
				;(async () => {
					const boxes = await getBoxes({ hiveId: +hiveId })
					if (!boxes?.length) return
					const sortedBoxes = [...boxes].sort((a, b) => a.position - b.position)
					const currentIndex = boxId
						? sortedBoxes.findIndex((b) => b.id === +boxId)
						: -1

					let nextIndex = currentIndex
					if (key === 'ArrowUp') {
						nextIndex =
							currentIndex < 0
								? 0
								: currentIndex >= sortedBoxes.length - 1
									? sortedBoxes.length - 1
									: currentIndex + 1
					} else {
						nextIndex = currentIndex <= 0 ? 0 : currentIndex - 1
					}

					if (nextIndex === currentIndex || nextIndex < 0) return
					const nextBox = sortedBoxes[nextIndex]
					navigate(`/apiaries/${apiaryId}/hives/${hiveId}/box/${nextBox.id}`, {
						replace: true,
					})
				})()
				return
			}

			if ((key === 'ArrowLeft' || key === 'ArrowRight') && boxId) {
				event.preventDefault()

				if (event.shiftKey && frameId) {
					shiftFocus(key === 'ArrowLeft' ? -1 : 1)
					return
				}

				;(async () => {
					const frames = await getFrames({ boxId: +boxId })
					if (!frames?.length) return
					const sortedFrames = [...frames].sort(
						(a, b) => a.position - b.position
					)
					const currentIndex = frameId
						? sortedFrames.findIndex((f) => f.id === +frameId)
						: -1

					let nextIndex = currentIndex
					if (key === 'ArrowLeft') {
						nextIndex = currentIndex <= 0 ? 0 : currentIndex - 1
					} else {
						nextIndex =
							currentIndex < 0
								? 0
								: currentIndex >= sortedFrames.length - 1
									? sortedFrames.length - 1
									: currentIndex + 1
					}

					if (nextIndex === currentIndex || nextIndex < 0) return

					const nextFrame = sortedFrames[nextIndex]
					const currentFrame =
						currentIndex >= 0 ? sortedFrames[currentIndex] : null
					const shouldStayOnRightSide =
						Boolean(currentFrame) && +frameSideId === +currentFrame.rightId
					const nextFrameSideId = shouldStayOnRightSide
						? nextFrame.rightId || nextFrame.leftId
						: nextFrame.leftId || nextFrame.rightId

					if (!nextFrameSideId) return

					navigate(
						`/apiaries/${apiaryId}/hives/${hiveId}/box/${boxId}/frame/${nextFrame.id}/${nextFrameSideId}`,
						{ replace: true }
					)
				})()
			}
		}

		document.addEventListener('keydown', onKeyDown, true)
		return () => document.removeEventListener('keydown', onKeyDown, true)
	}, [
		apiaryId,
		boxFrames,
		boxId,
		frameId,
		frameSideId,
		hasFrameRange,
		hiveId,
		mapTab,
		navigate,
	])

	// fetch url segments
	const isInspectionListView =
		apiaryId && hiveId && !window.location.pathname.includes('inspections/')

	// Determine the active tab based on the current URL
	useEffect(() => {
		if (location.pathname.includes('/treatments')) {
			setMapTab('treatments')
		} else if (location.pathname.includes('/inspections')) {
			setMapTab('inspections')
		} else if (location.pathname.includes('/metrics')) {
			setMapTab('metrics')
		} else {
			setMapTab('structure')
		}
	}, [location.pathname])

	const parsePositiveId = (value?: string) => {
		const parsed = Number(value)
		return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
	}
	const apiaryIdNum = parsePositiveId(apiaryId)
	const hiveIdNum = parsePositiveId(hiveId)
	const boxIdNum = parsePositiveId(boxId)
	const hasValidBoxId = Boolean(boxIdNum)

	// Model functions now handle invalid IDs
	const apiary = useLiveQuery(
		() => (apiaryIdNum ? getApiary(apiaryIdNum) : Promise.resolve(undefined)),
		[apiaryId || ''],
		null
	)
	const hive = useLiveQuery(
		() => (hiveIdNum ? getHive(hiveIdNum) : Promise.resolve(undefined)),
		[hiveId || ''],
		null
	)
	const box = useLiveQuery(
		() => (boxIdNum ? getBox(boxIdNum) : Promise.resolve(undefined)),
		[boxId || ''],
		null
	)
	const family = useLiveQuery(
		() => (hiveIdNum ? getFamilyByHive(hiveIdNum) : Promise.resolve(null)),
		[hiveId || '']
	)

	useEffect(() => {
		if (!hive) return
		syncHiveLineageLogs(hive).catch((e) =>
			console.error('Failed to sync lineage logs', e)
		)
	}, [
		hive?.id,
		hive?.splitDate,
		hive?.mergeDate,
		hive?.parentHive?.id,
		hive?.mergedIntoHive?.id,
		hive?.childHives?.length,
		hive?.mergedFromHives?.length,
	])

	useEffect(() => {
		if (boxId) return
		if (!apiaryId || !hiveId) return
		if (String(hive?.hiveType || '').toUpperCase() !== 'HORIZONTAL') return
		;(async () => {
			const boxes = await getBoxes({ hiveId: hiveIdNum })
			if (!boxes?.length) return
			const targetBox = boxes.find(
				(b) => b.type === boxTypes.LARGE_HORIZONTAL_SECTION
			)
			if (!targetBox?.id) return
			navigate(`/apiaries/${apiaryId}/hives/${hiveId}/box/${targetBox.id}`, {
				replace: true,
			})
		})()
	}, [apiaryId, boxId, hive?.hiveType, hiveId, navigate])

	if (apiary === null || hive === null) {
		return <Loader />
	}

	let loading, errorGet, errorNetwork

	// if local cache is empty - query
	const needsHiveBootstrap =
		!apiary ||
		!hive ||
		hive.inspectionCount === undefined ||
		hive.inspectionCount === null
	if (needsHiveBootstrap) {
		;({
			loading,
			error: errorGet,
			errorNetwork,
		} = useQuery(HIVE_QUERY, {
			variables: { id: hiveIdNum || 0, apiaryId: apiaryIdNum || 0 },
		}))

		if (loading) {
			return <Loader />
		}

		if (!hive) {
			return (
				<MessageNotFound msg={<T>Hive not found</T>}>
					<div>
						<T ctx="this is a not-found error message">
							Hive was either deleted, never existed or we have a navigation or
							backend error. You can create new hive from apiary list view
						</T>
					</div>
				</MessageNotFound>
			)
		}
	}

	// inline error from deeper components
	let errorMsg = <ErrorMsg error={error || errorGet || errorNetwork} />

	let breadcrumbs = composeBreadCrumbs(
		apiary,
		apiaryId,
		hive,
		hiveId,
		box,
		boxId,
		frameId
	)
	const isHorizontalHive =
		String(hive?.hiveType || '').toUpperCase() === 'HORIZONTAL'
	const useHorizontalStructureLayout =
		isHorizontalHive && mapTab === 'structure'
	const useCompactStructureMiddle =
		mapTab === 'structure' && !boxId && !useHorizontalStructureLayout

	const canEdit = isEditable(hive)
	const harvestScope =
		box && canEdit
			? getHarvestScope({
					boxType: box.type,
					hiveType: hive.hiveType,
					boxFrames,
					selectedFrames,
				})
			: null
	const frameTypeActions = boxIdNum && canEdit && (
		<FrameTypeActions
			key={boxIdNum}
			hiveId={hiveIdNum}
			boxId={boxIdNum}
			boxFrames={boxFrames}
			selectedFrames={selectedFrames}
		/>
	)
	const harvestButton = harvestScope && (
		<HarvestButton scope={harvestScope} onClick={() => setHarvestOpen(true)} />
	)
	const frameMenuItems = box && canEdit && (
		<>
			{frameTypeActions}
			{harvestButton}
			<Button
				color="red"
				title="Remove box"
				onClick={() => setOpenBoxRemoveDialogSignal((v) => v + 1)}
			>
				<DeleteIcon />
				<span>
					<T>Remove box</T>
				</span>
			</Button>
		</>
	)

	function onBoxClose(event) {
		event.stopPropagation()
		navigate(`/apiaries/${apiaryId}/hives/${hiveId}`, {
			replace: true,
		})
	}

	return (
		<>
			<ErrorGeneral />

			{errorMsg}

			{state && (
				<MessageSuccess
					title={<T>{state.title}</T>}
					message={<T>{state.message}</T>}
				/>
			)}

			{topNotice}

			<BreadCrumbs items={breadcrumbs} className={styles.breadcrumbsSky} />

			<HiveEditDetails
				apiaryId={apiaryId}
				hiveId={hiveId}
				apiaryType={apiary?.type}
				onTopMessageChange={setTopNotice}
				celebrateHiveCreated={celebrateHiveCreated}
			/>

			<div className={styles.tabsWrap}>
				<TabBar>
					<Tab isSelected={mapTab === 'structure'}>
						<NavLink
							to={`/apiaries/${apiaryId}/hives/${hiveId}`}
							className={({ isActive }) => (isActive ? styles.active : '')}
						>
							<T>Structure</T>
						</NavLink>
					</Tab>
					<Tab isSelected={mapTab === 'treatments'}>
						<NavLink
							to={`/apiaries/${apiaryId}/hives/${hiveId}/treatments`}
							className={({ isActive }) => (isActive ? styles.active : '')}
						>
							<T>Treatments</T>
						</NavLink>
					</Tab>

					<Tab isSelected={mapTab === 'inspections'}>
						<NavLink
							className={({ isActive }) => (isActive ? styles.active : '')}
							to={`/apiaries/${apiaryId}/hives/${hiveId}/inspections`}
						>
							<T>Inspections</T> ({hive.inspectionCount})
						</NavLink>
					</Tab>

					<Tab isSelected={mapTab === 'metrics'}>
						<NavLink
							to={`/apiaries/${apiaryId}/hives/${hiveId}/metrics`}
							className={({ isActive }) => (isActive ? styles.active : '')}
						>
							<T>Metrics</T>
						</NavLink>
					</Tab>
				</TabBar>
			</div>

			<div
				className={`${styles.boxesFrameWrap} ${
					useHorizontalStructureLayout ? styles.horizontalStructureLayout : ''
				}`}
			>
				{mapTab === 'structure' && (
					<div className={styles.boxesWrap}>
						<Boxes
							onError={onError}
							apiaryId={apiaryId}
							hiveId={hiveId}
							boxId={boxId}
							frameId={frameId}
							frameSideId={frameSideId}
							displayMode={displayMode}
							setDisplayMode={setDisplayMode}
							editable={isEditable(hive)}
							selectedFrameIds={selectedFrames.map((frame) => +frame.id)}
							onFrameRangeSelect={selectRangeTo}
						/>
						{frameId ? (
							canEdit && <FrameRangeHint />
						) : (
							<>
								{frameTypeActions}
								{harvestButton && (
									<div className={styles.harvestAction}>{harvestButton}</div>
								)}
							</>
						)}
						{isHarvestOpen && harvestScope && (
							<HarvestModal
								apiaryId={apiaryId}
								hiveId={hiveId}
								box={box}
								boxFrames={boxFrames}
								scope={harvestScope}
								onClose={() => setHarvestOpen(false)}
							/>
						)}
						<div className={styles.boxActionsUnderSections}>
							<HiveButtons
								apiaryId={apiaryId}
								hiveId={hiveId}
								box={box}
								frameId={frameId}
								mode="removeOnly"
								openRemoveDialogSignal={openBoxRemoveDialogSignal}
								onRemoveDialogSignalConsumed={() =>
									setOpenBoxRemoveDialogSignal(0)
								}
							/>
						</div>
					</div>
				)}

				<div
					className={`${styles.frameWrap} ${
						useCompactStructureMiddle ? styles.frameWrapCompact : ''
					}`}
				>
					{mapTab === 'treatments' && (
						<Treatments hiveId={hiveId} boxId={boxId} />
					)}
					{mapTab === 'inspections' && (
						<InspectionList breadcrumbs={breadcrumbs} />
					)}
					{mapTab === 'metrics' && <HiveWeightGraph hiveId={hiveId} />}

					{mapTab === 'structure' && (
						<div>
							{box && box.type === boxTypes.GATE && (
								<GateBox boxId={boxId} hiveId={hiveId} />
							)}
							<Frame
								box={box}
								apiaryId={apiaryId}
								boxId={boxId}
								frameId={frameId}
								hiveId={hiveId}
								frameSideId={frameSideId}
								extraButtons={null}
								menuItems={frameMenuItems}
								openRemoveDialogSignal={openFrameRemoveDialogSignal}
								onRemoveDialogSignalConsumed={() =>
									setOpenFrameRemoveDialogSignal(0)
								}
							/>

							<HiveButtons
								apiaryId={apiaryId}
								hiveId={hiveId}
								box={box}
								frameId={frameId}
								mode="nonRemove"
							/>

							{box && box.type === boxTypes.BOTTOM && (
								<BottomBox boxId={boxId} hiveId={hiveId} />
							)}
							{box && box.type === boxTypes.ROOF && (
								<RoofBox boxId={boxId} hiveId={hiveId} />
							)}

							{/* {!frameId && <Button
                            color="red"
                            loading={removingBox}
                            onClick={() => {
                                onBoxRemove(+box.id)
                            }}
                        ><DeleteIcon /> <T>Remove box</T></Button>} */}
						</div>
					)}
				</div>
				{mapTab === 'structure' && !boxId && (
					<div className={styles.logsWrap}>
						<HiveLogs hiveId={hiveId} apiaryId={apiaryId} />
					</div>
				)}
			</div>
		</>
	)
}

function composeBreadCrumbs(
	apiary: any,
	apiaryId: string,
	hive: any,
	hiveId: string,
	box: any,
	boxId: string,
	frameId: string
) {
	let breadcrumbs = []

	if (apiary) {
		breadcrumbs[0] = {
			name: (
				<>
					«{apiary.name}» <T>apiary</T>
				</>
			),
			uri: `/apiaries/${apiaryId}`,
		}
	}

	if (hive) {
		breadcrumbs[1] = {
			icon: <HiveIcon size={12} />,
			name: <>{hive.hiveNumber ? `#${hive.hiveNumber}` : <T>Hive</T>}</>,
			uri: `/apiaries/${apiaryId}/hives/${hiveId}`,
		}
	}

	if (box) {
		if (box.type === boxTypes.GATE) {
			breadcrumbs.push({
				name: (
					<>
						{box.id}{' '}
						<T ctx="this is part of the beehive where bees enter or exit">
							entrance
						</T>
					</>
				),
				uri: `/apiaries/${apiaryId}/hives/${hiveId}/box/${boxId}`,
			})
		} else if (box.type === boxTypes.BOTTOM) {
			breadcrumbs.push({
				name: (
					<>
						{box.id}{' '}
						<T ctx="this is the bottom board of the beehive used for varroa monitoring">
							bottom
						</T>
					</>
				),
				uri: `/apiaries/${apiaryId}/hives/${hiveId}/box/${boxId}`,
			})
		} else {
			breadcrumbs.push({
				name: (
					<>
						{box.id}{' '}
						<T ctx="this is a box or a section of the vertical beehive">
							section
						</T>
					</>
				),
				uri: `/apiaries/${apiaryId}/hives/${hiveId}/box/${boxId}`,
			})
		}
	}

	if (frameId) {
		breadcrumbs.push({
			name: (
				<>
					{frameId}{' '}
					<T ctx="this is internal wooden part of the beehive where bees have comb and store honey or keep eggs or larvae">
						frame
					</T>
				</>
			),
			uri: `/apiaries/${apiaryId}/hives/${hiveId}/box/${boxId}/frame/${frameId}`,
		})
	}
	return breadcrumbs
}

import { useRef, useEffect, useState } from 'react'
import { Chart } from 'lightweight-charts-react-components'
import ChartIcon from '@/icons/chartIcon.tsx'
import TableIcon from '@/icons/tableIcon.tsx'
import ChartHeading from '@/shared/chartHeading'
import Button from '@/shared/button'
import ViewSwitch from '@/shared/viewSwitch'
import T from '@/shared/translate'
import { useTheme } from '@/theme'
import AlertRulesPanel from './AlertRulesPanel'
import styles from './ChartContainer.module.less'

const isDisposedChartError = (error: unknown) =>
	error instanceof Error && error.message === 'Object is disposed'

interface ChartContainerProps {
	title: string
	emoji?: string
	value?: string
	info?: string
	chartRefs?: React.MutableRefObject<any[]>
	syncCharts?: (sourceChart: any) => void
	onVisibleTimeRangeChange?: (range: any) => void
	suspendTimeRangeSync?: boolean
	chartOptions?: any
	children: React.ReactNode
	showTable?: boolean
	tableData?: Array<{ label: string; value: any }>
	metricType?: string
	metricLabel?: string
	hives?: Array<{ id: string; name: string }>
	timeFrom?: number
	timeTo?: number
	minValue?: number
	maxValue?: number
	showAlertThresholds?: boolean
	selectedApiaryId?: string | null
}

export default function ChartContainer({
	title,
	emoji,
	value,
	info,
	chartRefs,
	syncCharts,
	onVisibleTimeRangeChange,
	suspendTimeRangeSync = false,
	chartOptions = {},
	children,
	showTable = false,
	tableData = [],
	metricType,
	metricLabel,
	hives = [],
	timeFrom,
	timeTo,
	minValue = 0,
	maxValue = 100,
	showAlertThresholds = true,
	selectedApiaryId,
}: ChartContainerProps) {
	const chartApiRef = useRef(null)
	const chartWrapperRef = useRef<HTMLDivElement>(null)
	const isChartDisposedRef = useRef(false)
	const [showTableView, setShowTableView] = useState(false)
	const [showAlertView, setShowAlertView] = useState(false)
	const [alertCount, setAlertCount] = useState(0)

	const isDark = useTheme() === 'dark'
	const chartHeight = Number(chartOptions?.height) || 300
	useEffect(() => {
		return () => {
			isChartDisposedRef.current = true
			chartApiRef.current = null
		}
	}, [])

	useEffect(() => {
		if (chartApiRef.current && chartRefs && syncCharts) {
			const currentChart = chartApiRef.current
			isChartDisposedRef.current = false
			chartRefs.current.push(currentChart)

			const handleVisibleTimeRangeChange = () => {
				if (isChartDisposedRef.current) return
				try {
					const range = currentChart.timeScale().getVisibleRange()
					if (!suspendTimeRangeSync) {
						syncCharts(currentChart)
						onVisibleTimeRangeChange?.(range)
					} else {
						console.debug('[weather-zoom] sync suspended for chart', {
							title,
							range,
						})
					}
				} catch (e) {
					if (!isDisposedChartError(e)) {
						console.error('Failed to handle chart time range change:', e)
					}
				}
			}

			currentChart
				.timeScale()
				.subscribeVisibleTimeRangeChange(handleVisibleTimeRangeChange)

			return () => {
				isChartDisposedRef.current = true
				if (chartRefs && chartRefs.current) {
					chartRefs.current = chartRefs.current.filter(
						(c) => c !== currentChart
					)
				}
				if (currentChart) {
					try {
						currentChart
							.timeScale()
							.unsubscribeVisibleTimeRangeChange(handleVisibleTimeRangeChange)
					} catch (e) {
						if (!isDisposedChartError(e)) {
							console.error('Failed to unsubscribe:', e)
						}
					}
				}
			}
		}
	}, [
		chartApiRef.current,
		chartRefs,
		syncCharts,
		onVisibleTimeRangeChange,
		suspendTimeRangeSync,
		title,
	])

	const handleChartInit = (chart: any) => {
		isChartDisposedRef.current = false
		chartApiRef.current = chart
	}

	useEffect(() => {
		const wrapper = chartWrapperRef.current
		if (!wrapper || typeof ResizeObserver === 'undefined') return

		let animationFrameId: number | null = null

		const handleResize = () => {
			if (isChartDisposedRef.current) return
			const chart = chartApiRef.current
			if (!chart) return
			const nextWidth = Math.max(1, Math.floor(wrapper.clientWidth))
			try {
				chart.resize(nextWidth, chartHeight)
			} catch (e) {
				if (!isDisposedChartError(e)) {
					console.error('Failed to resize chart:', e)
				}
			}
		}

		const resizeObserver = new ResizeObserver(() => {
			// WHY: ResizeObserver can fire after React starts route cleanup. Running resize in
			// the next animation frame lets cleanup cancel stale callbacks before they touch a disposed chart.
			if (animationFrameId !== null) {
				cancelAnimationFrame(animationFrameId)
			}
			animationFrameId = requestAnimationFrame(() => {
				animationFrameId = null
				handleResize()
			})
		})

		resizeObserver.observe(wrapper)
		handleResize()

		return () => {
			resizeObserver.disconnect()
			if (animationFrameId !== null) {
				cancelAnimationFrame(animationFrameId)
			}
		}
	}, [chartHeight, showTableView])

	const defaultChartOptions = {
		layout: {
			attributionLogo: false,
			// The chart is a canvas, so it cannot pick colors from CSS variables.
			background: { color: isDark ? '#181818' : '#ffffff' },
			textColor: isDark ? '#c4c4c4' : '#191919',
		},
		grid: {
			vertLines: { color: isDark ? '#333333' : '#d6dcde' },
			horzLines: { color: isDark ? '#333333' : '#d6dcde' },
		},
		timeScale: {
			timeVisible: true,
			secondsVisible: false,
			fixLeftEdge: true,
			fixRightEdge: true,
		},
		...chartOptions,
	}

	const exportToCSV = () => {
		if (tableData.length === 0) return

		const headers = Object.keys(tableData[0])
		const csvContent = [
			headers.join(','),
			...tableData.map((row) => headers.map((h) => row[h]).join(',')),
		].join('\n')

		const blob = new Blob([csvContent], { type: 'text/csv' })
		const url = URL.createObjectURL(blob)
		const a = document.createElement('a')
		a.href = url
		a.download = `${title.replace(/[^a-z0-9]/gi, '_')}.csv`
		a.click()
		URL.revokeObjectURL(url)
	}

	return (
		<div
			style={{
				paddingBottom: '8px',
				width: '100%',
				maxWidth: '100%',
				boxSizing: 'border-box',
				overflow: 'hidden',
			}}
		>
			<div
				style={{
					display: 'flex',
					flexDirection: 'column',
					gap: '4px',
					marginBottom: '4px',
				}}
			>
				<div
					style={{
						display: 'flex',
						justifyContent: 'space-between',
						alignItems: 'flex-start',
						flexWrap: 'wrap',
						gap: '8px',
					}}
				>
					<ChartHeading title={title} emoji={emoji} value={value} info={info} />
					<div className={styles.toolbar}>
						{metricType && metricLabel && hives.length > 0 && (
							<Button
								size="small"
								onClick={() => {
									setShowAlertView(!showAlertView)
								}}
								color={showAlertView ? 'orange' : 'gray'}
							>
								🔔 <T>Alerts</T>
								{alertCount > 0 ? ` (${alertCount})` : ''}
							</Button>
						)}
						{showTable && tableData.length > 0 && (
							<>
								<ViewSwitch
									className={styles.viewModeToggle}
									size="compact"
									value={showTableView ? 'table' : 'chart'}
									onChange={(view) => {
										const isTable = view === 'table'
										setShowTableView(isTable)
										if (isTable) {
											setShowAlertView(false)
										}
									}}
									options={[
										{
											value: 'chart',
											label: 'Chart view',
											icon: <ChartIcon size={16} />,
										},
										{
											value: 'table',
											label: 'Table view',
											icon: <TableIcon size={16} />,
										},
									]}
									aria-label="Switch between chart and table view"
								/>
								<Button size="small" onClick={exportToCSV}>
									📥 <T>CSV</T>
								</Button>
							</>
						)}
					</div>
				</div>
			</div>

			{showTableView && tableData.length > 0 ? (
				<div
					style={{
						maxHeight: '400px',
						overflow: 'auto',
						border: '1px solid var(--border-subtle, #eee)',
						marginTop: '8px',
						width: '100%',
						maxWidth: '100%',
						boxSizing: 'border-box',
					}}
				>
					<table
						style={{
							width: '100%',
							borderCollapse: 'collapse',
							fontSize: '13px',
						}}
					>
						<thead
							style={{
								position: 'sticky',
								top: 0,
								background: 'var(--surface-muted, #f5f5f5)',
								zIndex: 1,
							}}
						>
							<tr>
								{Object.keys(tableData[0]).map((header) => (
									<th
										key={header}
										style={{
											border: '1px solid var(--border-subtle, #ddd)',
											padding: '8px',
											textAlign: 'left',
											fontSize: '12px',
										}}
									>
										{header}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{tableData.map((row, idx) => (
								<tr key={idx}>
									{Object.values(row).map((cell, cellIdx) => (
										<td
											key={cellIdx}
											style={{
												border: '1px solid var(--border-subtle, #ddd)',
												padding: '8px',
												fontSize: '12px',
											}}
										>
											{cell}
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			) : (
				<>
					<div
						style={{
							width: '100%',
							maxWidth: '100%',
							overflow: 'hidden',
							boxSizing: 'border-box',
						}}
						ref={chartWrapperRef}
					>
						<Chart
							onInit={handleChartInit}
							options={defaultChartOptions}
							containerProps={{
								style: {
									width: '100%',
									height: `${chartHeight}px`,
									maxWidth: '100%',
									boxSizing: 'border-box',
								},
							}}
						>
							{children}
						</Chart>
					</div>
					{showAlertView && (
						<AlertRulesPanel
							metricType={metricType!}
							metricLabel={metricLabel!}
							hives={hives}
							onAlertCountChange={setAlertCount}
							selectedApiaryId={selectedApiaryId}
						/>
					)}
				</>
			)}
		</div>
	)
}

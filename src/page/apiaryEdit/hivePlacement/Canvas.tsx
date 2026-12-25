import React, { useRef, useEffect, useState } from 'react'
import {
	Obstacle,
	HivePlacement,
	Hive,
	HIVE_SIZE,
	CANVAS_HEIGHT,
} from './types'
import { calculateShadow } from './ShadowRenderer'

interface CanvasLabels {
	compassN: string
	compassS: string
	compassE: string
	compassW: string
	building: string
	tree: string
}

interface CanvasProps {
	canvasWidth: number
	canvasHeight?: number
	placements: Map<string, HivePlacement>
	obstacles: Obstacle[]
	hives: Hive[]
	sunAngle: number
	autoRotate: boolean
	selectedHive: string | null
	selectedObstacle: string | null
	addingObstacle: 'CIRCLE' | 'RECTANGLE' | null
	isDragging: boolean
	isDraggingRotation: boolean
	isDraggingObstacle: boolean
	isResizingObstacle: boolean
	isDraggingObstacleRotation: boolean
	isDraggingHeight: boolean
	isPanning: boolean
	panOffset: { x: number; y: number }
	focusPoint?: { x: number; y: number } | null
	zoomScale?: number
	readOnly?: boolean
	allowReadOnlyClick?: boolean
	readOnlyHitTest?: (x: number, y: number) => boolean
	isMobile?: boolean
	showCompass?: boolean
	showShadows?: boolean
	flightLineLength?: number
	showSelectionHandles?: boolean
	windDirection?: number | null
	windSpeed?: number | null
	windVisualTone?: 'good' | 'hot' | 'rain' | 'snow' | 'neutral'
	animateWind?: boolean
	labels: CanvasLabels
	onClick: (x: number, y: number) => void
	/** Returns true when the click that follows must be ignored */
	onMouseDown: (x: number, y: number, e?: any) => boolean | void
	onMouseMove: (x: number, y: number) => void
	onMouseUp: () => void
	onSunAngleChange: (angle: number) => void
	onAutoRotateToggle: () => void
}

// Smaller moves are treated as a click with a shaking hand
const DRAG_THRESHOLD_PX = 3

export default function Canvas({
	canvasWidth,
	canvasHeight = CANVAS_HEIGHT,
	placements,
	obstacles,
	hives,
	sunAngle,
	autoRotate,
	selectedHive,
	selectedObstacle,
	addingObstacle,
	isDragging,
	isDraggingRotation,
	isDraggingObstacle,
	isResizingObstacle,
	isDraggingObstacleRotation,
	isDraggingHeight,
	isPanning,
	panOffset,
	focusPoint = null,
	zoomScale,
	readOnly = false,
	allowReadOnlyClick = false,
	readOnlyHitTest,
	isMobile = false,
	showCompass = true,
	showShadows = true,
	flightLineLength = 60,
	showSelectionHandles = true,
	windDirection = null,
	windSpeed = null,
	windVisualTone = 'neutral',
	animateWind = false,
	labels,
	onClick,
	onMouseDown,
	onMouseMove,
	onMouseUp,
	onSunAngleChange,
	onAutoRotateToggle,
}: CanvasProps) {
	type WindParticle = {
		lane: number
		progress: number
		length: number
		radius: number
	}

	const canvasRef = useRef<HTMLCanvasElement>(null)
	const handleSize = isMobile ? 12 : 8
	const [isDraggingSun, setIsDraggingSun] = useState(false)
	// Browsers send a click after every drag that ends on the canvas
	const pressPointRef = useRef<{ x: number; y: number } | null>(null)
	const ignoreClickRef = useRef(false)
	const [isReadOnlyHoverInteractive, setIsReadOnlyHoverInteractive] =
		useState(false)
	const animationRef = useRef<number | null>(null)
	const windParticlesRef = useRef<WindParticle[]>([])
	const shouldShowWind = windDirection !== null && !Number.isNaN(windDirection)

	useEffect(() => {
		drawCanvas()
	}, [
		placements,
		obstacles,
		sunAngle,
		selectedHive,
		selectedObstacle,
		hives.length,
		canvasWidth,
		canvasHeight,
		panOffset,
		labels,
		focusPoint,
		zoomScale,
		showCompass,
		showShadows,
		windDirection,
		windSpeed,
		windVisualTone,
	])

	useEffect(() => {
		if (!animateWind || !shouldShowWind) {
			if (animationRef.current !== null) {
				cancelAnimationFrame(animationRef.current)
				animationRef.current = null
			}
			return
		}

		const animate = (timeMs: number) => {
			drawCanvas(timeMs)
			animationRef.current = requestAnimationFrame(animate)
		}

		animationRef.current = requestAnimationFrame(animate)

		return () => {
			if (animationRef.current !== null) {
				cancelAnimationFrame(animationRef.current)
				animationRef.current = null
			}
		}
	}, [
		animateWind,
		shouldShowWind,
		placements,
		obstacles,
		sunAngle,
		selectedHive,
		selectedObstacle,
		hives.length,
		canvasWidth,
		canvasHeight,
		panOffset,
		labels,
		focusPoint,
		zoomScale,
		showCompass,
		showShadows,
		windDirection,
		windSpeed,
		windVisualTone,
	])

	useEffect(() => {
		if (!shouldShowWind) {
			windParticlesRef.current = []
			return
		}

		const particleCount = 40
		const particles: WindParticle[] = []
		for (let i = 0; i < particleCount; i++) {
			particles.push({
				lane: (Math.random() - 0.5) * 2,
				progress: Math.random(),
				length: 8 + Math.random() * 18,
				radius:
					windVisualTone === 'snow'
						? 1.1 + Math.random() * 1.6
						: 0.8 + Math.random() * 1.2,
			})
		}
		windParticlesRef.current = particles
	}, [canvasWidth, canvasHeight, shouldShowWind, windVisualTone])

	const drawCanvas = (timeMs = 0) => {
		const canvas = canvasRef.current
		if (!canvas) return

		const ctx = canvas.getContext('2d')
		if (!ctx) return

		ctx.clearRect(0, 0, canvasWidth, canvasHeight)

		ctx.fillStyle = '#e8f5e9'
		ctx.fillRect(0, 0, canvasWidth, canvasHeight)

		ctx.save()
		if (focusPoint && zoomScale && zoomScale > 0) {
			ctx.translate(canvasWidth / 2, canvasHeight / 2)
			ctx.scale(zoomScale, zoomScale)
			ctx.translate(-focusPoint.x, -focusPoint.y)
		} else {
			ctx.translate(panOffset.x, panOffset.y)
		}

		if (showShadows) {
			calculateShadow(ctx, obstacles, placements, hives, sunAngle)
		}
		drawObstacles(ctx)
		drawHives(ctx)

		ctx.restore()

		if (shouldShowWind) {
			drawWindFlow(ctx, timeMs)
		}
		if (showCompass) {
			drawCompass(ctx)
		}
	}

	const getWindColor = () => {
		switch (windVisualTone) {
			case 'good':
				return 'rgba(67, 160, 71, 0.85)'
			case 'hot':
				return 'rgba(251, 192, 45, 0.9)'
			case 'rain':
				return 'rgba(33, 150, 243, 0.85)'
			case 'snow':
				return 'rgba(245, 250, 255, 0.95)'
			default:
				return 'rgba(120, 120, 120, 0.72)'
		}
	}

	const windVector = () => {
		const fromDirection = windDirection ?? 0
		const toDirection = (fromDirection + 180) % 360
		const rad = (toDirection * Math.PI) / 180
		return {
			x: Math.sin(rad),
			y: -Math.cos(rad),
			rotationRad: rad,
		}
	}

	const drawWindFlow = (ctx: CanvasRenderingContext2D, timeMs: number) => {
		const v = windVector()
		const p = { x: -v.y, y: v.x }
		const diag = Math.sqrt(
			canvasWidth * canvasWidth + canvasHeight * canvasHeight
		)
		const streamLength = diag * 1.35
		const centerX = canvasWidth / 2
		const centerY = canvasHeight / 2
		const particles = windParticlesRef.current
		const speedMetersPerSecond = Math.max(0, windSpeed ?? 0)
		const speedPixelsPerSecond = speedMetersPerSecond * 24
		const phaseSpeed =
			streamLength > 0 ? speedPixelsPerSecond / streamLength : 0
		const color = getWindColor()

		ctx.save()
		ctx.strokeStyle = color
		ctx.fillStyle = color
		ctx.lineWidth = 1.4
		ctx.lineCap = 'round'

		for (const particle of particles) {
			const lane = particle.lane * diag * 0.58
			const progress = (particle.progress + (timeMs / 1000) * phaseSpeed) % 1
			const along = progress * streamLength - streamLength / 2
			const x = centerX + v.x * along + p.x * lane
			const y = centerY + v.y * along + p.y * lane
			const tail = particle.length
			const tailX = x - v.x * tail
			const tailY = y - v.y * tail

			if (x < -30 || x > canvasWidth + 30 || y < -30 || y > canvasHeight + 30)
				continue

			ctx.beginPath()
			ctx.moveTo(tailX, tailY)
			ctx.lineTo(x, y)
			ctx.stroke()

			ctx.beginPath()
			ctx.arc(x, y, particle.radius, 0, Math.PI * 2)
			ctx.fill()
		}

		ctx.restore()
	}

	const drawCompass = (ctx: CanvasRenderingContext2D) => {
		const x = canvasWidth - 60
		const y = 60
		const radius = 40

		ctx.strokeStyle = '#333'
		ctx.lineWidth = 2
		ctx.beginPath()
		ctx.arc(x, y, radius, 0, Math.PI * 2)
		ctx.stroke()

		ctx.fillStyle = '#e53935'
		ctx.beginPath()
		ctx.moveTo(x, y - radius)
		ctx.lineTo(x - 8, y - radius + 15)
		ctx.lineTo(x + 8, y - radius + 15)
		ctx.closePath()
		ctx.fill()

		ctx.font = 'bold 14px Arial'
		ctx.fillStyle = '#333'
		ctx.textAlign = 'center'
		ctx.fillText(labels.compassN, x, y - radius - 10)
		ctx.fillText(labels.compassS, x, y + radius + 20)
		ctx.fillText(labels.compassE, x + radius + 15, y + 5)
		ctx.fillText(labels.compassW, x - radius - 15, y + 5)

		const angleRad = (sunAngle - 90) * (Math.PI / 180)
		const sunDistance = radius + 15
		const sunX = x + sunDistance * Math.cos(angleRad)
		const sunY = y + sunDistance * Math.sin(angleRad)

		if (autoRotate) {
			ctx.strokeStyle = 'rgba(255, 193, 7, 0.5)'
			ctx.lineWidth = 2
			ctx.setLineDash([4, 4])
			ctx.beginPath()
			ctx.arc(x, y, sunDistance, 0, Math.PI * 2)
			ctx.stroke()
			ctx.setLineDash([])
		}

		ctx.font = '24px Arial'
		ctx.textAlign = 'center'
		ctx.textBaseline = 'middle'
		ctx.fillText('☀️', sunX, sunY)
	}

	const drawObstacles = (ctx: CanvasRenderingContext2D) => {
		obstacles.forEach((obs) => {
			const isSelected = obs.id === selectedObstacle

			if (obs.type === 'CIRCLE' && obs.radius) {
				ctx.fillStyle = isSelected
					? 'rgba(76, 175, 80, 0.5)'
					: 'rgba(76, 175, 80, 0.3)'
				ctx.strokeStyle = isSelected ? '#43a047' : '#66bb6a'
				ctx.lineWidth = isSelected ? 3 : 2
				ctx.beginPath()
				ctx.arc(obs.x, obs.y, obs.radius, 0, Math.PI * 2)
				ctx.fill()
				ctx.stroke()

				if (isSelected) {
					ctx.fillStyle = '#2196F3'
					ctx.beginPath()
					ctx.arc(obs.x + obs.radius, obs.y, handleSize, 0, Math.PI * 2)
					ctx.fill()

					const heightHandleY = obs.y + obs.radius + 30
					ctx.fillStyle = '#4CAF50'
					ctx.beginPath()
					ctx.arc(obs.x, heightHandleY, handleSize, 0, Math.PI * 2)
					ctx.fill()

					ctx.strokeStyle = '#4CAF50'
					ctx.lineWidth = 1
					ctx.setLineDash([2, 2])
					ctx.beginPath()
					ctx.moveTo(obs.x, obs.y + obs.radius)
					ctx.lineTo(obs.x, heightHandleY)
					ctx.stroke()
					ctx.setLineDash([])
				}
			} else if (obs.type === 'RECTANGLE' && obs.width && obs.height) {
				ctx.save()
				ctx.translate(obs.x, obs.y)
				ctx.rotate(((obs.rotation || 0) * Math.PI) / 180)

				ctx.fillStyle = isSelected
					? 'rgba(158, 158, 158, 0.5)'
					: 'rgba(158, 158, 158, 0.3)'
				ctx.strokeStyle = isSelected ? '#757575' : '#9e9e9e'
				ctx.lineWidth = isSelected ? 3 : 2
				ctx.fillRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height)
				ctx.strokeRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height)

				ctx.restore()

				if (isSelected) {
					const rotRad = (obs.rotation || 0) * (Math.PI / 180)
					const resizeHandleX =
						obs.x +
						((obs.width / 2) * Math.cos(rotRad) -
							(obs.height / 2) * Math.sin(rotRad))
					const resizeHandleY =
						obs.y +
						((obs.width / 2) * Math.sin(rotRad) +
							(obs.height / 2) * Math.cos(rotRad))

					ctx.fillStyle = '#2196F3'
					ctx.beginPath()
					ctx.arc(resizeHandleX, resizeHandleY, handleSize, 0, Math.PI * 2)
					ctx.fill()

					const rotHandleDistance =
						Math.sqrt((obs.width / 2) ** 2 + (obs.height / 2) ** 2) + 20
					ctx.fillStyle = '#FF9800'
					ctx.beginPath()
					ctx.arc(obs.x + rotHandleDistance, obs.y, handleSize, 0, Math.PI * 2)
					ctx.fill()

					const heightHandleDistance =
						Math.sqrt((obs.width / 2) ** 2 + (obs.height / 2) ** 2) + 40
					ctx.fillStyle = '#4CAF50'
					ctx.beginPath()
					ctx.arc(
						obs.x,
						obs.y + heightHandleDistance,
						handleSize,
						0,
						Math.PI * 2
					)
					ctx.fill()

					ctx.strokeStyle = '#4CAF50'
					ctx.lineWidth = 1
					ctx.setLineDash([2, 2])
					ctx.beginPath()
					ctx.moveTo(obs.x, obs.y)
					ctx.lineTo(obs.x, obs.y + heightHandleDistance)
					ctx.stroke()
					ctx.setLineDash([])
				}
			}

			if (obs.label) {
				ctx.font = '12px Arial'
				ctx.fillStyle = '#333'
				ctx.textAlign = 'center'
				const translatedLabel =
					obs.type === 'RECTANGLE'
						? labels.building
						: obs.type === 'CIRCLE'
							? labels.tree
							: obs.label
				ctx.fillText(translatedLabel, obs.x, obs.y)
			}
		})
	}

	const drawHives = (ctx: CanvasRenderingContext2D) => {
		placements.forEach((placement) => {
			const hive = hives.find((h) => h.id === placement.hiveId)
			if (!hive) {
				console.log(
					'[Canvas] Skipping render for placement with non-existent hive:',
					placement.hiveId
				)
				return
			}
			const isSelected = placement.hiveId === selectedHive

			ctx.save()
			ctx.translate(placement.x, placement.y)
			ctx.rotate(((placement.rotation || 0) * Math.PI) / 180)

			if (isSelected && isMobile) {
				ctx.shadowColor = 'rgba(255, 160, 0, 0.6)'
				ctx.shadowBlur = 15
				ctx.shadowOffsetX = 0
				ctx.shadowOffsetY = 0
			}

			ctx.fillStyle = isSelected ? '#FFD54F' : '#FFF9C4'
			ctx.strokeStyle = isSelected ? '#FFA000' : '#FBC02D'
			ctx.lineWidth = isSelected ? (isMobile ? 4 : 3) : 2
			ctx.fillRect(-HIVE_SIZE / 2, -HIVE_SIZE / 2, HIVE_SIZE, HIVE_SIZE)
			ctx.strokeRect(-HIVE_SIZE / 2, -HIVE_SIZE / 2, HIVE_SIZE, HIVE_SIZE)

			if (isSelected && isMobile) {
				ctx.shadowColor = 'transparent'
				ctx.shadowBlur = 0
			}

			ctx.strokeStyle = isSelected ? '#2196F3' : '#1976D2'
			ctx.lineWidth = 2
			ctx.setLineDash([4, 4])
			ctx.beginPath()
			ctx.moveTo(0, -HIVE_SIZE / 2)
			ctx.lineTo(0, -HIVE_SIZE / 2 - flightLineLength)
			ctx.stroke()
			ctx.setLineDash([])

			ctx.fillStyle = isSelected ? '#2196F3' : '#1976D2'
			ctx.beginPath()
			ctx.moveTo(0, -HIVE_SIZE / 2 - flightLineLength)
			ctx.lineTo(-6, -HIVE_SIZE / 2 - flightLineLength + 12)
			ctx.lineTo(6, -HIVE_SIZE / 2 - flightLineLength + 12)
			ctx.closePath()
			ctx.fill()

			ctx.restore()

			if (isSelected && showSelectionHandles) {
				const rotHandleDistance = HIVE_SIZE / 2 + 20
				const rotHandleAngle = (placement.rotation || 0) * (Math.PI / 180)
				const rotHandleX =
					placement.x + rotHandleDistance * Math.sin(rotHandleAngle)
				const rotHandleY =
					placement.y - rotHandleDistance * Math.cos(rotHandleAngle)

				ctx.fillStyle = '#2196F3'
				ctx.beginPath()
				ctx.arc(rotHandleX, rotHandleY, handleSize, 0, Math.PI * 2)
				ctx.fill()
			}

			if (hive?.hiveNumber) {
				ctx.font = 'bold 12px Arial'
				ctx.fillStyle = '#333'
				ctx.textAlign = 'center'
				ctx.textBaseline = 'middle'
				ctx.fillText(`#${hive.hiveNumber}`, placement.x, placement.y)
			}
		})
	}

	const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
		if (readOnly && !allowReadOnlyClick) {
			return
		}
		const canvas = canvasRef.current
		if (!canvas) return

		const rect = canvas.getBoundingClientRect()
		const xRaw = e.clientX - rect.left
		const yRaw = e.clientY - rect.top

		if (ignoreClickRef.current) {
			ignoreClickRef.current = false
			return
		}

		if (readOnly && allowReadOnlyClick) {
			let x = xRaw - panOffset.x
			let y = yRaw - panOffset.y

			if (focusPoint && zoomScale && zoomScale > 0) {
				x = (xRaw - canvasWidth / 2) / zoomScale + focusPoint.x
				y = (yRaw - canvasHeight / 2) / zoomScale + focusPoint.y
			}

			onClick(x, y)
			return
		}

		if (!addingObstacle) {
			const compassX = canvasWidth - 60
			const compassY = 60
			const radius = 40
			const angleRad = (sunAngle - 90) * (Math.PI / 180)
			const sunDistance = radius + 15
			const sunX = compassX + sunDistance * Math.cos(angleRad)
			const sunY = compassY + sunDistance * Math.sin(angleRad)

			const distToSun = Math.sqrt((xRaw - sunX) ** 2 + (yRaw - sunY) ** 2)
			if (distToSun <= 15) {
				onAutoRotateToggle()
				return
			}
		}

		const x = xRaw - panOffset.x
		const y = yRaw - panOffset.y

		onClick(x, y)
	}

	const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
		if (readOnly) {
			return
		}
		const canvas = canvasRef.current
		if (!canvas) return

		const rect = canvas.getBoundingClientRect()
		const xRaw = e.clientX - rect.left
		const yRaw = e.clientY - rect.top
		pressPointRef.current = { x: xRaw, y: yRaw }
		ignoreClickRef.current = false

		if (!addingObstacle) {
			const compassX = canvasWidth - 60
			const compassY = 60
			const radius = 40
			const angleRad = (sunAngle - 90) * (Math.PI / 180)
			const sunDistance = radius + 15
			const sunX = compassX + sunDistance * Math.cos(angleRad)
			const sunY = compassY + sunDistance * Math.sin(angleRad)

			const distToSun = Math.sqrt((xRaw - sunX) ** 2 + (yRaw - sunY) ** 2)
			if (distToSun <= 15) {
				setIsDraggingSun(true)
				return
			}
		}

		const x = xRaw - panOffset.x
		const y = yRaw - panOffset.y

		ignoreClickRef.current = Boolean(onMouseDown(x, y, e))
	}

	const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
		if (readOnly) {
			if (allowReadOnlyClick && readOnlyHitTest) {
				const canvas = canvasRef.current
				if (!canvas) return

				const rect = canvas.getBoundingClientRect()
				const xRaw = e.clientX - rect.left
				const yRaw = e.clientY - rect.top

				let x = xRaw - panOffset.x
				let y = yRaw - panOffset.y

				if (focusPoint && zoomScale && zoomScale > 0) {
					x = (xRaw - canvasWidth / 2) / zoomScale + focusPoint.x
					y = (yRaw - canvasHeight / 2) / zoomScale + focusPoint.y
				}

				setIsReadOnlyHoverInteractive(readOnlyHitTest(x, y))
			}
			return
		}
		const canvas = canvasRef.current
		if (!canvas) return

		const rect = canvas.getBoundingClientRect()
		const xRaw = e.clientX - rect.left
		const yRaw = e.clientY - rect.top

		const press = pressPointRef.current
		if (
			press &&
			Math.hypot(xRaw - press.x, yRaw - press.y) > DRAG_THRESHOLD_PX
		) {
			ignoreClickRef.current = true
			// Otherwise the sun would move on from the chosen position
			if (isDraggingSun && autoRotate) onAutoRotateToggle()
			pressPointRef.current = null
		}

		if (isDraggingSun) {
			// Wait for a real drag: a click must only start or stop the sun
			if (pressPointRef.current) return
			const compassX = canvasWidth - 60
			const compassY = 60
			const dx = xRaw - compassX
			const dy = yRaw - compassY
			const angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90
			const normalizedAngle = ((angle % 360) + 360) % 360
			const clampedAngle = Math.max(90, Math.min(270, normalizedAngle))
			onSunAngleChange(clampedAngle)
			return
		}

		const x = isPanning ? xRaw : xRaw - panOffset.x
		const y = isPanning ? yRaw : yRaw - panOffset.y

		onMouseMove(x, y)
	}

	const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
		if (readOnly) {
			return
		}
		e.preventDefault()
		const canvas = canvasRef.current
		if (!canvas) return

		const rect = canvas.getBoundingClientRect()
		const touch = e.touches[0]
		const x = touch.clientX - rect.left - panOffset.x
		const y = touch.clientY - rect.top - panOffset.y

		onMouseDown(x, y, e)
	}

	const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
		if (readOnly) {
			return
		}
		e.preventDefault()
		const canvas = canvasRef.current
		if (!canvas) return

		const rect = canvas.getBoundingClientRect()
		const touch = e.touches[0]
		const x = isPanning
			? touch.clientX - rect.left
			: touch.clientX - rect.left - panOffset.x
		const y = isPanning
			? touch.clientY - rect.top
			: touch.clientY - rect.top - panOffset.y

		onMouseMove(x, y)
	}

	const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
		if (!readOnly) {
			e.preventDefault()
		}
		setIsDraggingSun(false)
		if (!readOnly) {
			onMouseUp()
		}
	}

	const handleMouseUp = () => {
		pressPointRef.current = null
		setIsDraggingSun(false)
		if (!readOnly) {
			onMouseUp()
		}
	}

	const handleMouseLeave = () => {
		pressPointRef.current = null
		setIsDraggingSun(false)
		setIsReadOnlyHoverInteractive(false)
		if (!readOnly) {
			onMouseUp()
		}
	}

	return (
		<canvas
			ref={canvasRef}
			width={canvasWidth}
			height={canvasHeight}
			onClick={handleCanvasClick}
			onMouseDown={handleCanvasMouseDown}
			onMouseMove={handleCanvasMouseMove}
			onMouseUp={handleMouseUp}
			onMouseLeave={handleMouseLeave}
			onContextMenu={(e) => e.preventDefault()}
			onTouchStart={handleTouchStart}
			onTouchMove={handleTouchMove}
			onTouchEnd={handleTouchEnd}
			onTouchCancel={handleTouchEnd}
			style={{
				borderTop: '2px solid var(--border-subtle, #ccc)',
				borderBottom: '2px solid var(--border-subtle, #ccc)',
				cursor: isDraggingSun
					? 'grabbing'
					: readOnly
						? allowReadOnlyClick && isReadOnlyHoverInteractive
							? 'pointer'
							: 'default'
						: isPanning
							? 'move'
							: addingObstacle
								? 'crosshair'
								: isDragging || isDraggingRotation || isDraggingObstacle
									? 'grabbing'
									: isResizingObstacle || isDraggingObstacleRotation
										? 'nwse-resize'
										: isDraggingHeight
											? 'ns-resize'
											: 'pointer',
				display: 'block',
				width: '100%',
				height: 'auto',
				touchAction: readOnly ? 'auto' : 'none',
			}}
		/>
	)
}

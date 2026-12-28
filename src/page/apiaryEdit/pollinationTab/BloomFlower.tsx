import styles from './BloomFlower.module.less'

const PETAL_ANGLES = [180, -140, 140, -100, 100, -60, 60, -20, 20]

type BloomFlowerProps = {
	openness: number
}

export default function BloomFlower({ openness }: BloomFlowerProps) {
	return (
		<svg
			className={styles.flower}
			viewBox="0 0 48 60"
			width="48"
			height="60"
			aria-hidden="true"
		>
			<path className={styles.stem} d="M24 24C24 38 23 46 24 59" />
			<path
				className={styles.leaf}
				d="M24 54C15 55 10 50 9 44 17 44 23 47 24 54Z"
			/>
			<path
				className={styles.leaf}
				d="M24 50C32 50 37 46 38 40 30 40 25 43 24 50Z"
			/>
			<g className={openness > 0 ? styles.swaying : undefined}>
				{PETAL_ANGLES.map((angle) => (
					<path
						key={angle}
						className={styles.petal}
						d="M24 24C16 17 18 6 24 3 30 6 32 17 24 24Z"
						style={{
							transform: `rotate(${angle * openness}deg) scale(${0.75 + 0.25 * openness})`,
						}}
					/>
				))}
				<path
					className={styles.sepals}
					d="M24 27C17 25 16 18 18 12 20 15 22 16 24 11 26 16 28 15 30 12 32 18 31 25 24 27Z"
					style={{ transform: `scale(${1 - openness})` }}
				/>
				<circle
					className={styles.center}
					cx="24"
					cy="24"
					r="6"
					style={{ transform: `scale(${openness})` }}
				/>
			</g>
		</svg>
	)
}

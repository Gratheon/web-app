import styles from './index.module.less'

type ViewOption<Value extends string> = {
	value: Value
	label: string
	icon: any
}

type ViewSwitchProps<Value extends string> = {
	value: Value
	options: ViewOption<Value>[]
	onChange: (value: Value) => void
	className?: string
	'aria-label'?: string
	size?: 'default' | 'compact'
}

export default function ViewSwitch<Value extends string>({
	value,
	options,
	onChange,
	className = '',
	size = 'default',
	...rest
}: ViewSwitchProps<Value>) {
	const classNames = [
		styles.viewSwitch,
		size === 'compact' ? styles.compact : '',
		className,
	]
		.filter(Boolean)
		.join(' ')

	return (
		<div {...rest} role="group" className={classNames}>
			{options.map((option) => {
				const isSelected = option.value === value

				return (
					<button
						key={option.value}
						type="button"
						data-view={option.value}
						aria-pressed={isSelected}
						aria-label={option.label}
						title={option.label}
						className={`${styles.option} ${isSelected ? styles.selected : ''}`}
						onClick={() => {
							if (!isSelected) {
								onChange(option.value)
							}
						}}
					>
						{option.icon}
					</button>
				)
			})}
		</div>
	)
}

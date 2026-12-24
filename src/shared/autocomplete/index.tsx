import { useId, useMemo, useState } from 'preact/hooks'

import styles from './styles.module.less'

export type AutocompleteOption = {
	value: string
	// secondary text, also matched by the search
	hint?: string
}

interface AutocompleteProps {
	value: string
	onChange: (value: string) => void
	options: AutocompleteOption[]
	placeholder?: string
	ariaLabel?: string
	className?: string
}

// Free-text input with suggestions: values outside of the options are allowed
export default function Autocomplete({
	value,
	onChange,
	options,
	placeholder,
	ariaLabel,
	className = '',
}: AutocompleteProps) {
	const listId = useId()
	const [isOpen, setIsOpen] = useState(false)
	const [activeIndex, setActiveIndex] = useState(-1)

	const search = value.trim().toLowerCase()
	const filteredOptions = useMemo(
		() =>
			options.filter((option) =>
				`${option.value} ${option.hint || ''}`.toLowerCase().includes(search)
			),
		[options, search]
	)
	const isListVisible = isOpen && filteredOptions.length > 0
	const activeOption = isListVisible ? filteredOptions[activeIndex] : undefined

	function close() {
		setIsOpen(false)
		setActiveIndex(-1)
	}

	function select(option: AutocompleteOption) {
		onChange(option.value)
		close()
	}

	function onKeyDown(e: KeyboardEvent) {
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault()
			setIsOpen(true)
			const count = filteredOptions.length
			if (!count) return
			if (e.key === 'ArrowDown') {
				setActiveIndex((index) => (index + 1) % count)
			} else {
				setActiveIndex((index) => (index <= 0 ? count - 1 : index - 1))
			}
		} else if (e.key === 'Enter' && activeOption) {
			e.preventDefault()
			select(activeOption)
		} else if (e.key === 'Escape' && isListVisible) {
			e.preventDefault()
			close()
		}
	}

	return (
		<div
			className={`${styles.autocomplete} ${className}`}
			onFocusOut={(e: any) => {
				if (!e.currentTarget.contains(e.relatedTarget)) {
					close()
				}
			}}
		>
			<input
				type="text"
				role="combobox"
				autoComplete="off"
				aria-label={ariaLabel}
				aria-autocomplete="list"
				aria-expanded={isListVisible}
				aria-controls={listId}
				aria-activedescendant={
					activeOption ? `${listId}-${activeIndex}` : undefined
				}
				className={styles.input}
				value={value}
				placeholder={placeholder}
				onFocus={() => setIsOpen(true)}
				onClick={() => setIsOpen(true)}
				onInput={(e: any) => {
					onChange(e.target.value)
					setIsOpen(true)
					setActiveIndex(-1)
				}}
				onKeyDown={onKeyDown}
			/>
			{isListVisible && (
				<div id={listId} role="listbox" className={styles.options}>
					{filteredOptions.map((option, index) => (
						<div
							key={option.value}
							id={`${listId}-${index}`}
							role="option"
							aria-selected={index === activeIndex}
							className={styles.option}
							ref={(el) => {
								if (index === activeIndex) {
									el?.scrollIntoView?.({ block: 'nearest' })
								}
							}}
							// keep focus in the input, otherwise blur closes the list before click
							onMouseDown={(e) => e.preventDefault()}
							onClick={() => select(option)}
						>
							<span>{option.value}</span>
							{option.hint && (
								<span className={styles.hint}>{option.hint}</span>
							)}
						</div>
					))}
				</div>
			)}
		</div>
	)
}

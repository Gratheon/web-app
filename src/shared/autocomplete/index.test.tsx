import { render as renderPreact } from 'preact'
import { useState } from 'preact/hooks'
import { act } from 'preact/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import Autocomplete from './index'

const options = [
	{ value: 'Oxalic acid' },
	{ value: 'APIXPERT', hint: 'Fluvalinate strips' },
	{ value: 'APIFLUVA', hint: 'Fluvalinate strips' },
]

function Host() {
	const [value, setValue] = useState('')
	return <Autocomplete value={value} onChange={setValue} options={options} />
}

describe('Autocomplete', () => {
	let container: HTMLDivElement
	const input = () => container.querySelector('input')!
	const items = () => [
		...container.querySelectorAll<HTMLElement>('[role=option]'),
	]
	const names = () => items().map((el) => el.firstElementChild!.textContent)
	const type = (text: string) =>
		act(() => {
			input().value = text
			input().dispatchEvent(new Event('input', { bubbles: true }))
		})
	const press = (key: string) =>
		act(() => {
			input().dispatchEvent(
				new KeyboardEvent('keydown', { key, bubbles: true })
			)
		})

	beforeEach(() => {
		container = document.createElement('div')
		document.body.appendChild(container)
		act(() => renderPreact(<Host />, container))
	})
	afterEach(() => {
		act(() => renderPreact(null, container))
		container.remove()
	})

	it('shows all options on focus and closes on blur', () => {
		expect(items()).toHaveLength(0)
		act(() => input().focus())
		expect(items()).toHaveLength(3)
		act(() => input().blur())
		expect(items()).toHaveLength(0)
	})

	it('filters by value and by hint', () => {
		type('oxal')
		expect(names()).toEqual(['Oxalic acid'])
		type('fluvalinate')
		expect(names()).toEqual(['APIXPERT', 'APIFLUVA'])
	})

	it('selects an option by click', () => {
		type('apix')
		act(() => items()[0].click())
		expect(input().value).toBe('APIXPERT')
		expect(items()).toHaveLength(0)
	})

	it('selects an option with the keyboard', () => {
		type('api')
		press('ArrowDown')
		press('ArrowDown')
		press('Enter')
		expect(input().value).toBe('APIFLUVA')
	})

	it('keeps custom text', () => {
		type('Thymol')
		press('Enter')
		expect(input().value).toBe('Thymol')
		expect(items()).toHaveLength(0)
	})
})

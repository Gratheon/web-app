import { beforeEach, describe, expect, it } from 'vitest'

import { applyTheme, getThemePreference, setThemePreference } from './index'

describe('theme', () => {
	beforeEach(() => {
		localStorage.clear()
		delete document.documentElement.dataset.theme
	})

	it('defaults to light, also for unknown stored values', () => {
		expect(getThemePreference()).toBe('light')
		localStorage.setItem('theme', 'neon')
		applyTheme()
		expect(document.documentElement.dataset.theme).toBe('light')
	})

	it('stores and applies the selected theme', () => {
		setThemePreference('dark')
		expect(localStorage.getItem('theme')).toBe('dark')
		expect(document.documentElement.dataset.theme).toBe('dark')
	})
})

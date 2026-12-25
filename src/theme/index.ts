import { useEffect, useState } from 'react'

export const THEME_PREFERENCES = ['light', 'dark', 'system'] as const
export type ThemePreference = (typeof THEME_PREFERENCES)[number]
export type Theme = 'light' | 'dark'

// Keep the key and the attribute in sync with the inline script in index.html,
// which applies the theme before the first paint.
export const THEME_STORAGE_KEY = 'theme'
const THEME_CHANGE_EVENT = 'gratheon-theme-change'
const SYSTEM_DARK_QUERY = '(prefers-color-scheme: dark)'

export function getThemePreference(): ThemePreference {
	try {
		const stored = localStorage.getItem(THEME_STORAGE_KEY) as ThemePreference
		return THEME_PREFERENCES.includes(stored) ? stored : 'light'
	} catch {
		return 'light'
	}
}

export function resolveTheme(preference: ThemePreference): Theme {
	if (preference !== 'system') return preference
	return window.matchMedia?.(SYSTEM_DARK_QUERY).matches ? 'dark' : 'light'
}

export function getCurrentTheme(): Theme {
	if (typeof document === 'undefined') return 'light'
	return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function applyTheme(preference = getThemePreference()) {
	const theme = resolveTheme(preference)
	document.documentElement.dataset.theme = theme
	document
		.querySelector('meta[name="theme-color"]')
		?.setAttribute('content', theme === 'dark' ? '#181818' : '#ffffff')
	window.dispatchEvent(new Event(THEME_CHANGE_EVENT))
}

export function setThemePreference(preference: ThemePreference) {
	try {
		localStorage.setItem(THEME_STORAGE_KEY, preference)
	} catch (error) {
		console.warn('[theme] Failed to store theme preference', error)
	}
	applyTheme(preference)
}

/** Applies the stored theme and follows OS and other-tab changes. */
export function initTheme() {
	applyTheme()
	window
		.matchMedia?.(SYSTEM_DARK_QUERY)
		.addEventListener?.('change', () => applyTheme())
	window.addEventListener('storage', (event) => {
		if (event.key === THEME_STORAGE_KEY) applyTheme()
	})
}

/** For canvas-based UI, which cannot use CSS variables. */
export function useTheme(): Theme {
	const [theme, setTheme] = useState<Theme>(getCurrentTheme)

	useEffect(() => {
		const update = () => setTheme(getCurrentTheme())
		update()
		window.addEventListener(THEME_CHANGE_EVENT, update)
		return () => window.removeEventListener(THEME_CHANGE_EVENT, update)
	}, [])

	return theme
}

const STORAGE_KEY = 'redirect-after-login'

export function saveRedirectAfterLogin(path: string) {
	localStorage.setItem(STORAGE_KEY, path)
}

/** Returns the page the anonymous visitor wanted to open. It is returned only once. */
export function takeRedirectAfterLogin(): string | null {
	const path = localStorage.getItem(STORAGE_KEY)
	localStorage.removeItem(STORAGE_KEY)

	// "//host" would lead to another website
	return path?.startsWith('/') && !path.startsWith('//') ? path : null
}

import { afterEach, describe, expect, it } from 'vitest'

import { getShareToken } from './shareToken'

describe('getShareToken', () => {
	afterEach(() => {
		window.history.replaceState(null, '', '/')
		localStorage.clear()
	})

	it('returns the token of the opened share page', () => {
		window.history.replaceState(
			null,
			'',
			'/apiaries/3/hives/16/inspections/1/share/token-1'
		)
		expect(getShareToken()).toBe('token-1')
	})

	it('returns nothing on other pages, even if a token was stored earlier', () => {
		localStorage.setItem('shareToken', 'token-1')
		for (const path of [
			'/account/register',
			'/account/authenticate',
			'/apiaries/3/hives/16/inspections/1',
		]) {
			window.history.replaceState(null, '', path)
			expect(getShareToken()).toBeNull()
		}
	})
})

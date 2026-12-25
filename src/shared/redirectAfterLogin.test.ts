import { beforeEach, describe, expect, it } from 'vitest'

import {
	saveRedirectAfterLogin,
	takeRedirectAfterLogin,
} from './redirectAfterLogin'

describe('redirectAfterLogin', () => {
	beforeEach(() => localStorage.clear())

	it('returns the saved page once', () => {
		saveRedirectAfterLogin('/hive-transfer/abc')

		expect(takeRedirectAfterLogin()).toBe('/hive-transfer/abc')
		expect(takeRedirectAfterLogin()).toBeNull()
	})

	it.each(['//evil.example', 'https://evil.example'])(
		'ignores another website: %s',
		(path) => {
			saveRedirectAfterLogin(path)
			expect(takeRedirectAfterLogin()).toBeNull()
		}
	)
})

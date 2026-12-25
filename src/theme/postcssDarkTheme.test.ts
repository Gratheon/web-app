// @vitest-environment node
import { preprocessCSS, resolveConfig } from 'vite'
import { describe, expect, it } from 'vitest'

import postcssDarkTheme, { toDarkColor } from './postcssDarkTheme'

async function compile(css: string) {
	const config = await resolveConfig(
		{
			configFile: false,
			css: { postcss: { plugins: [postcssDarkTheme()] } },
		},
		'build'
	)
	return (await preprocessCSS(css, '/test.css', config)).code
}

describe('toDarkColor', () => {
	it('swaps light surfaces and dark text', () => {
		expect(toDarkColor('white', 'bg')).toBe('#181818')
		expect(toDarkColor('#000', 'fg')).toBe('#eeeeee')
	})

	it('keeps accents, light text and transparent colors', () => {
		expect(toDarkColor('#2f8b0b', 'bg')).toBeNull()
		expect(toDarkColor('white', 'fg')).toBeNull()
		expect(toDarkColor('rgba(0, 0, 0, 0)', 'bg')).toBeNull()
	})
})

describe('postcssDarkTheme', () => {
	it('keeps the light color as fallback and defines the dark one', async () => {
		const css = await compile('.a { background: white }')
		expect(css).toContain('background: var(--dk-bg-ffffff, white)')
		expect(css).toMatch(
			/:root\[data-theme='dark'\]\s*{\s*--dk-bg-ffffff: #181818/
		)
	})

	it('does not lighten text on an accent background', async () => {
		const css = await compile('.a { background: #ffc107; color: #333 }')
		expect(css).not.toContain('--dk-')
	})

	it('skips urls and rules marked as ignored', async () => {
		const css = await compile(
			'.a { background: url(#fff) }\n.b { /* dark-theme: ignore */ color: #333 }'
		)
		expect(css).not.toContain('--dk-')
	})
})

/**
 * Build-time PostCSS plugin that derives the dark theme from the light styles.
 *
 * WHY: page styles hardcode light colors in 100+ less files. Instead of
 * maintaining a second copy, every color literal `X` becomes `var(--dk-*, X)`.
 * The variables are defined only under `:root[data-theme='dark']`, so the light
 * theme always falls back to the exact original color.
 *
 * To hand-tune a color, use `var(--your-token, <light color>)` with the token
 * defined in index.css, or put `/* dark-theme: ignore *\/` inside a rule (or at the top of a
 * file) to keep its colors identical in both themes.
 */

type Rgba = { r: number; g: number; b: number; a: number }
type Lch = { l: number; c: number; h: number }
export type ColorRole = 'bg' | 'fg' | 'bd'

const IGNORE_COMMENT = 'dark-theme: ignore'

const NAMED_COLORS: Record<string, string> = {
	white: '#ffffff',
	black: '#000000',
	gray: '#808080',
	grey: '#808080',
}

const COLOR_PATTERN =
	/url\([^)]*\)|#[0-9a-f]{3,8}\b|rgba?\([^()]*\)|(?<![\w-])(?:white|black|gr[ae]y)(?![\w-])/gi

function parseColor(literal: string): Rgba | null {
	const value = NAMED_COLORS[literal.toLowerCase()] || literal.toLowerCase()

	if (value.startsWith('#')) {
		let hex = value.slice(1)
		if (hex.length === 3 || hex.length === 4) {
			hex = [...hex].map((char) => char + char).join('')
		}
		if (hex.length !== 6 && hex.length !== 8) return null
		const channel = (index: number) =>
			parseInt(hex.slice(index * 2, index * 2 + 2), 16)
		return {
			r: channel(0),
			g: channel(1),
			b: channel(2),
			a: hex.length === 8 ? channel(3) / 255 : 1,
		}
	}

	const parts = value.match(/^rgba?\(([^()]*)\)$/)?.[1].match(/[\d.]+%?/g)
	if (!parts || parts.length < 3) return null
	const number = (part: string, scale: number) =>
		part.endsWith('%') ? (parseFloat(part) / 100) * scale : parseFloat(part)

	return {
		r: number(parts[0], 255),
		g: number(parts[1], 255),
		b: number(parts[2], 255),
		a: parts[3] === undefined ? 1 : number(parts[3], 1),
	}
}

// OKLCH keeps perceived lightness comparable between hues, unlike HSL.
function toLch({ r, g, b }: Rgba): Lch {
	const [lr, lg, lb] = [r, g, b].map((channel) => {
		const x = channel / 255
		return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
	})
	const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
	const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
	const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
	const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
	const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s

	return {
		l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
		c: Math.hypot(A, B),
		h: Math.atan2(B, A),
	}
}

function fromLch({ l, c, h }: Lch, a: number): string {
	const A = c * Math.cos(h)
	const B = c * Math.sin(h)
	const L = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3
	const M = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3
	const S = (l - 0.0894841775 * A - 1.291485548 * B) ** 3
	const channels = [
		4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
		-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
		-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
	].map((x) => {
		const clamped = Math.min(1, Math.max(0, x))
		const gamma =
			clamped <= 0.0031308
				? clamped * 12.92
				: 1.055 * clamped ** (1 / 2.4) - 0.055
		return Math.round(gamma * 255)
	})

	return a < 1
		? `rgba(${channels.join(', ')}, ${Number(a.toFixed(3))})`
		: `#${channels.map((x) => x.toString(16).padStart(2, '0')).join('')}`
}

/** Returns the dark counterpart, or null when the color works in both themes. */
export function toDarkColor(literal: string, role: ColorRole): string | null {
	const rgba = parseColor(literal)
	if (!rgba || rgba.a === 0) return null
	const { l, c, h } = toLch(rgba)

	if (role === 'bg') {
		// Faint black overlays (hover states) are invisible on dark surfaces.
		if (l < 0.2 && rgba.a <= 0.2) return `rgba(255, 255, 255, ${rgba.a})`
		// Faint white overlays are highlights on top of colored elements.
		if (l > 0.95 && rgba.a <= 0.4) return null
		// Saturated and dark colors are accents (buttons, badges): keep them.
		if (l < 0.7 || c >= 0.15) return null
		return fromLch(
			{ l: 0.21 + (1 - l) * 1.1, c: Math.min(c * 1.2, 0.09), h },
			rgba.a
		)
	}

	if (role === 'fg') {
		if (l < 0.7) {
			return fromLch({ l: 0.95 - l * 0.42, c: Math.min(c, 0.13), h }, rgba.a)
		}
		// Light gray text means "disabled" on white, so it must recede on dark too.
		if (l < 0.88 && c < 0.04) return fromLch({ l: 0.55, c, h }, rgba.a)
		return null
	}

	if (l >= 0.7 && c < 0.15 && rgba.a > 0.4) {
		return fromLch({ l: 0.3 + (1 - l) * 0.9, c: Math.min(c, 0.07), h }, rgba.a)
	}
	if (l < 0.5 && c < 0.04 && rgba.a > 0.4) {
		return fromLch({ l: 0.62, c, h }, rgba.a)
	}
	return null
}

function getRole(property: string): ColorRole | null {
	const prop = property.toLowerCase()
	if (prop === 'background' || prop === 'background-color') return 'bg'
	if (prop === 'background-image') return 'bg'
	if (
		prop === 'color' ||
		prop === 'text-decoration' ||
		prop === 'text-decoration-color' ||
		prop === 'caret-color'
	) {
		return 'fg'
	}
	if (
		/^(border|outline|column-rule)(?!.*(radius|width|style|image))/.test(prop)
	)
		return 'bd'
	return null
}

/** True when the background stays as is, so text on it must stay as well. */
function keepsBackground(value: string): boolean {
	const colors = value.match(COLOR_PATTERN) || []
	return colors.some((literal) => {
		const rgba = parseColor(literal)
		return rgba && rgba.a >= 0.5 && toDarkColor(literal, 'bg') === null
	})
}

function variableName(literal: string, role: ColorRole): string {
	const { r, g, b, a } = parseColor(literal)!
	const hex = [r, g, b, ...(a < 1 ? [a * 255] : [])]
		.map((x) => Math.round(x).toString(16).padStart(2, '0'))
		.join('')
	return `--dk-${role}-${hex}`
}

const hasIgnoreComment = (node: any) =>
	Boolean(
		node.nodes?.some(
			(child: any) =>
				child.type === 'comment' && child.text.includes(IGNORE_COMMENT)
		)
	)

export default function postcssDarkTheme() {
	return {
		postcssPlugin: 'gratheon-dark-theme',
		// Runs once over the compiled less, before CSS modules rename selectors.
		OnceExit(root: any, { Rule, Declaration }: any) {
			if (hasIgnoreComment(root)) return
			const variables = new Map<string, string>()

			root.walkRules((rule: any) => {
				if (hasIgnoreComment(rule)) return
				const declarations = (rule.nodes || []).filter(
					(node: any) => node.type === 'decl'
				)
				const isAccent = declarations.some(
					(decl: any) =>
						getRole(decl.prop) === 'bg' && keepsBackground(decl.value)
				)

				for (const decl of declarations) {
					const role = getRole(decl.prop)
					if (!role || (isAccent && role !== 'bg')) continue

					decl.value = decl.value.replace(COLOR_PATTERN, (literal: string) => {
						const dark = toDarkColor(literal, role)
						if (!dark) return literal
						const name = variableName(literal, role)
						variables.set(name, dark)
						return `var(${name}, ${literal})`
					})
				}
			})

			if (variables.size === 0) return
			root.append(
				new Rule({
					selector: ":root[data-theme='dark']",
					source: root.source,
					nodes: [...variables].map(
						([prop, value]) =>
							new Declaration({ prop, value, source: root.source })
					),
				})
			)
		},
	}
}

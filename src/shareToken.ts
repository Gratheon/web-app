const SHARE_PATH =
	/^\/apiaries\/[^/]+\/hives\/[^/]+\/inspections\/[^/]+\/share\/([^/]+)\/?$/

/**
 * Share token of the currently opened share page.
 *
 * WHY: it is read from the URL and not stored. graphql-router denies mutations for
 * share tokens, so a remembered token would block login and registration for a guest
 * who once opened a share link.
 */
export function getShareToken(): string | null {
	if (typeof window === 'undefined') return null

	const match = window.location.pathname.match(SHARE_PATH)
	return match ? decodeURIComponent(match[1]) : null
}

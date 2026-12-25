import { useEffect, useState } from 'react'

export function useObjectUrl(file?: File) {
	const [url, setUrl] = useState<string>()

	useEffect(() => {
		if (!file) return setUrl(undefined)
		const next = URL.createObjectURL(file)
		setUrl(next)
		return () => URL.revokeObjectURL(next)
		// Every database read returns another File object with the same content
	}, [file?.size, file?.lastModified])

	return url
}

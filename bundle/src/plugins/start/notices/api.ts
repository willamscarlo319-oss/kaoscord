import { FetchTimeout, MaxPages, NoticesUrl, PageSize } from './constants'
import { collectNotices, parseNotices } from './notices'
import type { Notice } from './notices'

async function fetchPage(after?: number): Promise<Notice[]> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), FetchTimeout)
    try {
        const url = after ? `${NoticesUrl}?after=${after}` : NoticesUrl
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return parseNotices(await response.json())
    } finally {
        clearTimeout(timer)
    }
}

export function fetchAllNotices(): Promise<Notice[]> {
    return collectNotices(fetchPage, PageSize, MaxPages)
}

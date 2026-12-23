const pad = (value: number) => String(value).padStart(2, '0')

export function formatNoticeDate(ms: number): string {
    const date = new Date(ms)
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} às ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function unreadLabel(title: string, unread: number): string {
    if (unread <= 0) return title
    return `${title} (${unread > 99 ? '99+' : unread})`
}

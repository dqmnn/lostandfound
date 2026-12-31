import { Bell } from 'lucide-react'
import { Link } from 'react-router-dom'
import { t } from '../lib/i18n/index.ts'
import { useUnread } from '../lib/queries.ts'

export function NoticeLink() {
  const unread = useUnread()
  return (
    <Link
      to="/mine/notifications"
      aria-label={unread ? t.notifications.unreadLink(unread) : t.notifications.title}
      className="-mx-2.5 inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-md font-bold text-accent hover:bg-wash"
    >
      <Bell aria-hidden className="text-ink" />
      {unread > 0 && <span>{unread}</span>}
    </Link>
  )
}

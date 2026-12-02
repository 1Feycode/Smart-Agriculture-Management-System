import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState } from '../components/common/EmptyState'
import { ErrorState } from '../components/common/ErrorState'
import { LoadingState } from '../components/common/LoadingState'
import { StatusBadge } from '../components/common/StatusBadge'
import { useAuth } from '../hooks/useAuth'
import { listNotifications, markNotificationRead, notificationErrorMessage } from '../services/notificationService'
import {
  formatNotificationType,
  type NotificationPage,
  type NotificationRecord,
} from '../types/notification'

type NotificationFilter = 'all' | 'unread'

export function NotificationsPage() {
  const { user } = useAuth()
  const [records, setRecords] = useState<NotificationRecord[]>([])
  const [cursor, setCursor] = useState<NotificationPage['nextCursor']>(null)
  const [loadedUid, setLoadedUid] = useState<string | null>(null)
  const [filter, setFilter] = useState<NotificationFilter>('all')
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [markingReadId, setMarkingReadId] = useState<string | null>(null)
  const uid = user?.uid ?? ''

  useEffect(() => {
    let active = true
    if (!uid) return
    void listNotifications(uid)
      .then((page) => {
        if (!active) return
        setRecords(page.records)
        setCursor(page.nextCursor)
        setError(null)
      })
      .catch((loadError: unknown) => {
        if (!active) return
        setError(notificationErrorMessage(loadError))
        setRecords([])
        setCursor(null)
      })
      .finally(() => {
        if (active) setLoadedUid(uid)
      })
    return () => {
      active = false
    }
  }, [uid])

  const visibleRecords = useMemo(
    () => filter === 'unread' ? records.filter((record) => record.readAt === null) : records,
    [filter, records],
  )

  async function handleLoadMore() {
    if (!uid || !cursor || loadingMore) return
    setLoadingMore(true)
    setActionError(null)
    try {
      const page = await listNotifications(uid, cursor)
      setRecords((current) => [...current, ...page.records])
      setCursor(page.nextCursor)
    } catch (loadError) {
      setActionError(notificationErrorMessage(loadError))
    } finally {
      setLoadingMore(false)
    }
  }

  async function handleMarkRead(record: NotificationRecord) {
    if (record.readAt || markingReadId) return
    setMarkingReadId(record.id)
    setActionError(null)
    try {
      const readAt = await markNotificationRead(record.id)
      setRecords((current) => current.map((item) => (
        item.id === record.id ? { ...item, readAt } : item
      )))
    } catch (markError) {
      setActionError(notificationErrorMessage(markError))
    } finally {
      setMarkingReadId(null)
    }
  }

  if (loadedUid !== uid) return <LoadingState label="Loading your notifications..." />
  if (error && records.length === 0) return <ErrorState message={error} />

  const unreadCount = records.filter((record) => record.readAt === null).length

  return (
    <div className="notifications-page">
      {error && <div className="account-feedback account-feedback--error" role="alert">{error}</div>}
      {actionError && <div className="account-feedback account-feedback--error" role="alert">{actionError}</div>}
      <div className="notifications-page__toolbar">
        <p role="status">
          {unreadCount} unread in the loaded notifications{cursor ? ' (more available)' : ''}.
        </p>
        <div className="notifications-page__filters" role="group" aria-label="Filter notifications">
          <button
            type="button"
            className={filter === 'all' ? 'button button--primary' : 'button button--secondary'}
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
          >
            All
          </button>
          <button
            type="button"
            className={filter === 'unread' ? 'button button--primary' : 'button button--secondary'}
            aria-pressed={filter === 'unread'}
            onClick={() => setFilter('unread')}
          >
            Unread
          </button>
        </div>
      </div>

      {visibleRecords.length === 0 ? (
        <EmptyState
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description={filter === 'unread'
            ? 'Unread notifications from the loaded history will appear here.'
            : 'Notifications will appear here when trusted notification workflows are enabled.'}
        />
      ) : (
        <div className="notification-list">
          {visibleRecords.map((record) => (
            <NotificationCard
              key={record.id}
              record={record}
              markingRead={markingReadId === record.id}
              onMarkRead={() => void handleMarkRead(record)}
            />
          ))}
        </div>
      )}

      {cursor && (
        <button
          className="button button--secondary"
          type="button"
          disabled={loadingMore}
          onClick={() => void handleLoadMore()}
        >
          {loadingMore ? 'Loading...' : 'Load older notifications'}
        </button>
      )}
    </div>
  )
}

interface NotificationCardProps {
  record: NotificationRecord
  markingRead: boolean
  onMarkRead: () => void
}

function NotificationCard({ record, markingRead, onMarkRead }: NotificationCardProps) {
  return (
    <article className={`notification-card${record.readAt ? ' notification-card--read' : ''}`}>
      <div className="notification-card__heading">
        <div>
          <h2>{record.title}</h2>
          <p>{formatNotificationType(record.type)}</p>
        </div>
        <StatusBadge
          label={record.readAt ? 'Read' : 'Unread'}
          tone={record.readAt ? 'neutral' : 'info'}
        />
      </div>
      <p className="notification-card__body">{record.body}</p>
      <div className="notification-card__footer">
        <time dateTime={record.createdAt.toDate().toISOString()}>
          {record.createdAt.toDate().toLocaleString()}
        </time>
        {record.entityPath && isSafeInternalPath(record.entityPath) && (
          <Link className="text-link" to={record.entityPath}>Open related record</Link>
        )}
        {!record.readAt && (
          <button
            className="button button--secondary"
            type="button"
            disabled={markingRead}
            onClick={onMarkRead}
          >
            {markingRead ? 'Marking read...' : 'Mark as read'}
          </button>
        )}
      </div>
    </article>
  )
}

function isSafeInternalPath(path: string): boolean {
  return path.startsWith('/') && !path.startsWith('//') && !path.includes('\\')
}

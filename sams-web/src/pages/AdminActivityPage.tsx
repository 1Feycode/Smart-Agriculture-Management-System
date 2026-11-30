import { useEffect, useState } from 'react'
import { EmptyState } from '../components/common/EmptyState'
import { ErrorState } from '../components/common/ErrorState'
import { LoadingState } from '../components/common/LoadingState'
import { listRecentActivityLogs } from '../services/activityLogService'
import type { ActivityLog } from '../types/activityLog'
import { formatActivityAction } from '../types/activityLog'

export function AdminActivityPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void listRecentActivityLogs()
      .then((records) => {
        if (!active) return
        setLogs(records)
        setError(null)
      })
      .catch((loadError: unknown) => {
        if (!active) return
        setError(loadError instanceof Error ? loadError.message : 'The activity log could not be loaded.')
      })
      .finally(() => {
        if (active) setLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  if (!loaded) return <LoadingState label="Loading activity history..." />
  if (error && logs.length === 0) return <ErrorState message={error} />

  return (
    <div className="activity-page">
      {error && <div className="account-feedback account-feedback--error" role="alert">{error}</div>}
      <p className="profile-page__intro">
        Recent privileged and module actions. Activity records are append-only and cannot be edited or deleted through the app.
      </p>
      {logs.length === 0 ? (
        <EmptyState title="No activity recorded" description="Administrative and privileged module actions will appear here." />
      ) : (
        <div className="activity-log-list" role="list">
          {logs.map((log) => (
            <article className="activity-log-card" role="listitem" key={log.id}>
              <div>
                <h2>{formatActivityAction(log.action)}</h2>
                <p>{log.entityType} <code>{log.entityId}</code></p>
              </div>
              <dl>
                <div><dt>Actor</dt><dd><code>{log.actorUid}</code></dd></div>
                <div><dt>Occurred</dt><dd>{log.occurredAt.toDate().toLocaleString()}</dd></div>
              </dl>
              {log.reason && <p><strong>Reason:</strong> {log.reason}</p>}
              {log.beforeSummary && (
                <p><strong>Before:</strong> {formatSummary(log.beforeSummary)}</p>
              )}
              {log.afterSummary && (
                <p><strong>After:</strong> {formatSummary(log.afterSummary)}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

function formatSummary(summary: Record<string, string | number | boolean | null>): string {
  return Object.entries(summary)
    .map(([key, value]) => `${key}: ${value === null ? 'none' : String(value)}`)
    .join('; ')
}

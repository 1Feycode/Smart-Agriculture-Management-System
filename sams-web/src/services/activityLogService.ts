import { initializeFirebase } from '../lib/firebase'
import type { ActivityLog, ActivityLogInput } from '../types/activityLog'

export async function createActivityLog(
  actorUid: string,
  input: ActivityLogInput,
): Promise<void> {
  const services = await getFirebaseServices()
  const sdk = await import('firebase/firestore')
  await sdk.addDoc(sdk.collection(services.firestore, 'activityLogs'), {
    actorUid,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    occurredAt: sdk.serverTimestamp(),
    ...(input.reason?.trim() ? { reason: input.reason.trim().slice(0, 500) } : {}),
    ...(input.beforeSummary ? { beforeSummary: input.beforeSummary } : {}),
    ...(input.afterSummary ? { afterSummary: input.afterSummary } : {}),
    ...(input.requestId ? { requestId: input.requestId.slice(0, 100) } : {}),
  })
}

export async function listRecentActivityLogs(limitCount = 50): Promise<ActivityLog[]> {
  const services = await getFirebaseServices()
  const sdk = await import('firebase/firestore')
  const snapshot = await sdk.getDocs(sdk.query(
    sdk.collection(services.firestore, 'activityLogs'),
    sdk.orderBy('occurredAt', 'desc'),
    sdk.limit(Math.min(Math.max(limitCount, 1), 100)),
  ))

  return snapshot.docs.map((item) => parseActivityLog(item.data(), item.id))
}

function parseActivityLog(value: unknown, id: string): ActivityLog {
  if (!isRecord(value)) throw new Error('This activity record has an invalid format.')
  const {
    actorUid,
    action,
    entityType,
    entityId,
    occurredAt,
    reason,
    beforeSummary,
    afterSummary,
    requestId,
  } = value

  if (
    typeof actorUid !== 'string'
    || typeof action !== 'string'
    || typeof entityType !== 'string'
    || typeof entityId !== 'string'
    || !isTimestamp(occurredAt)
  ) {
    throw new Error('This activity record is incomplete or invalid.')
  }

  return {
    id,
    actorUid,
    action: action as ActivityLog['action'],
    entityType: entityType as ActivityLog['entityType'],
    entityId,
    occurredAt,
    ...(typeof reason === 'string' ? { reason } : {}),
    ...(isRecord(beforeSummary) ? { beforeSummary: beforeSummary as ActivityLog['beforeSummary'] } : {}),
    ...(isRecord(afterSummary) ? { afterSummary: afterSummary as ActivityLog['afterSummary'] } : {}),
    ...(typeof requestId === 'string' ? { requestId } : {}),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isTimestamp(value: unknown): value is ActivityLog['occurredAt'] {
  return isRecord(value)
    && typeof value.seconds === 'number'
    && typeof value.nanoseconds === 'number'
    && 'toDate' in value
    && typeof value.toDate === 'function'
}

async function getFirebaseServices() {
  const services = await initializeFirebase()
  if (!services) {
    throw new Error('Firebase is not configured. Add the required VITE_FIREBASE values to sams-web/.env.')
  }
  return services
}

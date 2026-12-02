import { initializeFirebase } from '../lib/firebase'
import type { Timestamp } from 'firebase/firestore'
import {
  isNotificationType,
  type NotificationPage,
  type NotificationRecord,
} from '../types/notification'

const pageSize = 25

export async function listNotifications(
  recipientUid: string,
  cursor?: NotificationPage['nextCursor'],
): Promise<NotificationPage> {
  const { firestore } = await getFirebaseServices()
  const sdk = await import('firebase/firestore')
  const snapshot = await sdk.getDocs(sdk.query(
    sdk.collection(firestore, 'notifications'),
    sdk.where('recipientUid', '==', recipientUid),
    sdk.orderBy('createdAt', 'desc'),
    ...(cursor ? [sdk.startAfter(cursor)] : []),
    sdk.limit(pageSize),
  ))

  return {
    records: snapshot.docs.map((item) => parseNotification(item.data(), item.id)),
    nextCursor: snapshot.docs.length === pageSize ? snapshot.docs[snapshot.docs.length - 1] : null,
  }
}

export async function markNotificationRead(notificationId: string): Promise<Timestamp> {
  const { firestore } = await getFirebaseServices()
  const sdk = await import('firebase/firestore')
  const readAt = sdk.Timestamp.now()
  await sdk.updateDoc(sdk.doc(firestore, 'notifications', notificationId), {
    readAt: sdk.serverTimestamp(),
  })
  return readAt
}

function parseNotification(value: unknown, id: string): NotificationRecord {
  if (!isRecord(value)) throw new Error('This notification has an invalid format.')
  const { recipientUid, type, title, body, entityPath, createdAt, readAt, dedupeKey } = value
  if (
    typeof recipientUid !== 'string'
    || !isNotificationType(type)
    || typeof title !== 'string'
    || typeof body !== 'string'
    || (entityPath !== undefined && typeof entityPath !== 'string')
    || !isTimestamp(createdAt)
    || (readAt !== null && !isTimestamp(readAt))
    || typeof dedupeKey !== 'string'
  ) {
    throw new Error('This notification is incomplete or invalid.')
  }

  return {
    id,
    recipientUid,
    type,
    title,
    body,
    ...(typeof entityPath === 'string' ? { entityPath } : {}),
    createdAt,
    readAt,
    dedupeKey,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isTimestamp(value: unknown): value is NotificationRecord['createdAt'] {
  return isRecord(value)
    && typeof value.seconds === 'number'
    && typeof value.nanoseconds === 'number'
    && 'toDate' in value
    && typeof value.toDate === 'function'
    && 'toMillis' in value
    && typeof value.toMillis === 'function'
}

async function getFirebaseServices() {
  const services = await initializeFirebase()
  if (!services) {
    throw new Error('Firebase is not configured. Add the required VITE_FIREBASE values to sams-web/.env.')
  }
  return services
}

export function notificationErrorMessage(error: unknown): string {
  const code = getErrorCode(error)
  if (code === 'permission-denied') {
    return 'You do not have permission to access this notification.'
  }
  if (code === 'unavailable' || code === 'deadline-exceeded' || code === 'network-request-failed') {
    return 'Notifications could not be reached. Check your connection and try again.'
  }
  return error instanceof Error ? error.message : 'The notification request could not be completed.'
}

function getErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined
  return typeof error.code === 'string' ? error.code.replace(/^firestore\//, '') : undefined
}

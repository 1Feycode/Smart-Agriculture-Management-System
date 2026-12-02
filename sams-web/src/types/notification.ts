import type { DocumentData, QueryDocumentSnapshot, Timestamp } from 'firebase/firestore'

export const NOTIFICATION_TYPES = [
  'question_answered',
  'recommendation_reviewed',
  'recommendation_needs_information',
  'weather_alert',
  'market_price_update',
  'account_status_changed',
  'administrative_action',
] as const

export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

export interface NotificationRecord {
  id: string
  recipientUid: string
  type: NotificationType
  title: string
  body: string
  entityPath?: string
  createdAt: Timestamp
  readAt: Timestamp | null
  dedupeKey: string
}

export interface NotificationPage {
  records: NotificationRecord[]
  nextCursor: QueryDocumentSnapshot<DocumentData> | null
}

export function isNotificationType(value: unknown): value is NotificationType {
  return NOTIFICATION_TYPES.some((type) => type === value)
}

export function formatNotificationType(type: NotificationType): string {
  return type
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

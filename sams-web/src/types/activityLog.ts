import type { Timestamp } from 'firebase/firestore'

export const ACTIVITY_ACTIONS = [
  'staff_account_created',
  'role_changed',
  'account_status_changed',
  'crop_created',
  'crop_updated',
  'crop_category_created',
  'crop_category_updated',
  'soil_expert_assigned',
  'soil_expert_unassigned',
  'soil_reviewed',
  'farm_created',
  'farm_updated',
  'farm_status_changed',
] as const

export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number]

export interface ActivityLogInput {
  action: ActivityAction
  entityType: 'user' | 'farm' | 'crop' | 'cropCategory' | 'soilTest'
  entityId: string
  reason?: string
  beforeSummary?: Record<string, string | number | boolean | null>
  afterSummary?: Record<string, string | number | boolean | null>
  requestId?: string
}

export interface ActivityLog extends ActivityLogInput {
  id: string
  actorUid: string
  occurredAt: Timestamp
}

export function formatActivityAction(action: ActivityAction): string {
  return action
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

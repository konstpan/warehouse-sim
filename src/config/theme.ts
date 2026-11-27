import type { ServiceLevel } from '@/domain/entities'
import type { ZoneKind } from '@/domain/layout'

/** Colours shared by the 3D scene and the dashboard. */
export const serviceLevelColors: Record<ServiceLevel, string> = {
  express: '#d33f3f',
  standard: '#d38a1f',
  economy: '#2e8b57',
}

export const inboundColor = '#4a6cf7'

export const zoneColors: Record<ZoneKind, string> = {
  storage: '#3b82f6',
  bulk: '#8b5cf6',
  shipping: '#f59e0b',
  receiving: '#10b981',
  pack: '#ec4899',
  yard: '#64748b',
}

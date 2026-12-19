import { adminGet } from '@/lib/http'
import type { QueueStats, QueueWorkloadItem, SystemStatus } from '@/types/api'

export function fetchQueueStats() {
  return adminGet<QueueStats>('/system/getQueueStats')
}

export function fetchQueueWorkload() {
  return adminGet<QueueWorkloadItem[]>('/system/getQueueWorkload')
}

export function fetchQueueSystemStatus() {
  return adminGet<SystemStatus>('/system/getSystemStatus')
}

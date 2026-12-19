import { adminGet, adminPost } from '@/lib/http'
import type { Notice } from '@/types/api'

export function fetchNotices() {
  return adminGet<Notice[]>('/notice/fetch')
}

export function saveNotice(payload: Record<string, unknown>) {
  return adminPost<boolean>('/notice/save', payload)
}

export function dropNotice(id: number) {
  return adminPost<boolean>('/notice/drop', { id })
}

export function toggleNotice(id: number) {
  return adminPost<boolean>('/notice/show', { id })
}

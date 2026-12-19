import { adminGet, adminPost } from '@/lib/http'
import type { Knowledge, KnowledgeSummary } from '@/types/api'

export function fetchKnowledgeList() {
  return adminGet<KnowledgeSummary[]>('/knowledge/fetch')
}

export function fetchKnowledgeDetail(id: number) {
  return adminGet<Knowledge>('/knowledge/fetch', { id })
}

export function fetchKnowledgeCategories() {
  return adminGet<Array<string | number>>('/knowledge/getCategory')
}

export function saveKnowledge(payload: Record<string, unknown>) {
  return adminPost<boolean>('/knowledge/save', payload)
}

export function dropKnowledge(id: number) {
  return adminPost<boolean>('/knowledge/drop', { id })
}

export function toggleKnowledge(id: number) {
  return adminPost<boolean>('/knowledge/show', { id })
}

export function sortKnowledge(knowledgeIds: number[]) {
  return adminPost<boolean>('/knowledge/sort', { knowledge_ids: knowledgeIds })
}

import { adminGetPage, adminPost, downloadFile } from '@/lib/http'
import { adminPath } from '@/lib/runtime'
import type { Giftcard } from '@/types/api'

export interface GiftcardQuery {
  current: number
  pageSize: number
}

export function fetchGiftcards(params: GiftcardQuery) {
  return adminGetPage<Giftcard>('/giftcard/fetch', params as unknown as Record<string, unknown>)
}

export function saveGiftcard(payload: Record<string, unknown>) {
  return adminPost<boolean>('/giftcard/generate', payload)
}

/** 批量生成时后端直接返回 CSV，不是 JSON */
export function downloadGiftcardCsv(payload: Record<string, unknown>) {
  return downloadFile(adminPath('/giftcard/generate'), payload)
}

export function dropGiftcard(id: number) {
  return adminPost<boolean>('/giftcard/drop', { id })
}

import { adminGetPage, adminPost, downloadFile } from '@/lib/http'
import { adminPath } from '@/lib/runtime'
import type { Coupon } from '@/types/api'

export interface CouponQuery {
  current: number
  pageSize: number
}

export function fetchCoupons(params: CouponQuery) {
  return adminGetPage<Coupon>('/coupon/fetch', params as unknown as Record<string, unknown>)
}

export function saveCoupon(payload: Record<string, unknown>) {
  return adminPost<boolean>('/coupon/generate', payload)
}

/** 批量生成时后端直接返回 CSV，不是 JSON */
export function downloadCouponCsv(payload: Record<string, unknown>) {
  return downloadFile(adminPath('/coupon/generate'), payload)
}

export function dropCoupon(id: number) {
  return adminPost<boolean>('/coupon/drop', { id })
}

export function toggleCoupon(id: number) {
  return adminPost<boolean>('/coupon/show', { id })
}

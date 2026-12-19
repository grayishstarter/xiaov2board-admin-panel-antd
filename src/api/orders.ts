import { adminGetPage, adminPost } from '@/lib/http'
import type { FilterRule, Order } from '@/types/api'

export interface OrderQuery {
  current: number
  pageSize: number
  is_commission?: number
  filter?: FilterRule[]
}

export function fetchOrders(params: OrderQuery) {
  return adminGetPage<Order>('/order/fetch', params as unknown as Record<string, unknown>)
}

export function fetchOrderDetail(id: number) {
  return adminPost<Order>('/order/detail', { id })
}

export function updateOrderCommission(tradeNo: string, commissionStatus: number) {
  return adminPost<boolean>('/order/update', {
    trade_no: tradeNo,
    commission_status: commissionStatus,
  })
}

export function assignOrder(payload: {
  email: string
  plan_id: number
  total_amount: number
  period: string
}) {
  return adminPost<boolean>('/order/assign', payload)
}

export function markOrderPaid(tradeNo: string) {
  return adminPost<boolean>('/order/paid', { trade_no: tradeNo })
}

export function cancelOrder(tradeNo: string) {
  return adminPost<boolean>('/order/cancel', { trade_no: tradeNo })
}
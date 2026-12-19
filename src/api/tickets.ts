import { adminGet, adminGetPage, adminPost } from '@/lib/http'
import type { Ticket, TicketDetail } from '@/types/api'

export interface TicketQuery {
  current: number
  pageSize: number
  status?: number
  reply_status?: number[]
  email?: string
}

export function fetchTickets(params: TicketQuery) {
  return adminGetPage<Ticket>('/ticket/fetch', params as unknown as Record<string, unknown>)
}

export function fetchTicketDetail(id: number) {
  return adminGet<TicketDetail>('/ticket/fetch', { id })
}

export function replyTicket(payload: { id: number; message: string }) {
  return adminPost<boolean>('/ticket/reply', payload)
}

export function closeTicket(id: number) {
  return adminPost<boolean>('/ticket/close', { id })
}

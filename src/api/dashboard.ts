import { adminGet, getToken } from '@/lib/http'
import type { DashboardOverview, ServerRank, StatPoint, UserRank } from '@/types/api'

export function fetchSiteConfig() {
  return adminGet<{ site: Record<string, any> }>('/config/fetch', { key: 'site' })
}

export function fetchOverview() {
  return adminGet<DashboardOverview>('/stat/getOverride')
}

/**
 * 与原版后台一致：请求 Horizon 监控接口，通过 status（running / paused / inactive）
 * 判断队列服务是否正常。监控接口使用 admin 中间件，需要携带后台 authorization 令牌。
 */
export async function fetchQueueMonitorStatus(): Promise<string | null> {
  const base = window.settings?.host || window.location.origin
  let origin = window.location.origin
  try {
    origin = new URL(`${base}/api/v1`).origin
  } catch {
    origin = window.location.origin
  }
  const token = getToken()
  const response = await fetch(`${origin}/monitor/api/stats`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(token ? { authorization: token } : {}),
    },
  })
  if (!response.ok) return null
  const data = (await response.json()) as { status?: string }
  return data?.status ?? null
}

export function fetchTrend() {
  return adminGet<StatPoint[]>('/stat/getOrder')
}

export function fetchServerTodayRank() {
  return adminGet<ServerRank[]>('/stat/getServerTodayRank')
}

export function fetchServerLastRank() {
  return adminGet<ServerRank[]>('/stat/getServerLastRank')
}

export function fetchUserTodayRank() {
  return adminGet<UserRank[]>('/stat/getUserTodayRank')
}

export function fetchUserLastRank() {
  return adminGet<UserRank[]>('/stat/getUserLastRank')
}
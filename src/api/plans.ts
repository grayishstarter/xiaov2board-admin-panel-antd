import { adminGet, adminPost } from '@/lib/http'
import { cachedRequest, invalidateCache } from '@/lib/cache'
import type { Plan } from '@/types/api'

const PLANS_CACHE_KEY = 'plans'

export function fetchPlans(options: { force?: boolean } = {}) {
  return cachedRequest(PLANS_CACHE_KEY, () => adminGet<Plan[]>('/plan/fetch'), options)
}

export async function savePlan(payload: Record<string, unknown>) {
  const result = await adminPost<boolean>('/plan/save', payload)
  invalidateCache(PLANS_CACHE_KEY)
  return result
}

export async function updatePlan(payload: { id: number; show?: number; renew?: number }) {
  const result = await adminPost<boolean>('/plan/update', payload)
  invalidateCache(PLANS_CACHE_KEY)
  return result
}

export async function dropPlan(id: number) {
  const result = await adminPost<boolean>('/plan/drop', { id })
  invalidateCache(PLANS_CACHE_KEY)
  return result
}

export async function sortPlans(planIds: number[]) {
  const result = await adminPost<boolean>('/plan/sort', { plan_ids: planIds })
  invalidateCache(PLANS_CACHE_KEY)
  return result
}

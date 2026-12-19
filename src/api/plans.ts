import { adminGet, adminPost } from '@/lib/http'
import type { Plan } from '@/types/api'

export function fetchPlans() {
  return adminGet<Plan[]>('/plan/fetch')
}

export function savePlan(payload: Record<string, unknown>) {
  return adminPost<boolean>('/plan/save', payload)
}

export function updatePlan(payload: { id: number; show?: number; renew?: number }) {
  return adminPost<boolean>('/plan/update', payload)
}

export function dropPlan(id: number) {
  return adminPost<boolean>('/plan/drop', { id })
}

export function sortPlans(planIds: number[]) {
  return adminPost<boolean>('/plan/sort', { plan_ids: planIds })
}
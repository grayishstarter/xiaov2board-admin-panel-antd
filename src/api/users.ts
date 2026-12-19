import { adminGet, adminGetPage, adminPost, downloadFile, http } from '@/lib/http'
import { adminPath } from '@/lib/runtime'
import type { FilterRule, User, UserStatRecord } from '@/types/api'

export interface UserQuery {
  current: number
  pageSize: number
  sort?: string
  sort_type?: 'ASC' | 'DESC'
  filter?: FilterRule[]
}

export function fetchUsers(params: UserQuery) {
  return adminGetPage<User>('/user/fetch', params as unknown as Record<string, unknown>)
}

export function fetchUserDetail(id: number) {
  return adminGet<User>('/user/getUserInfoById', { id })
}

export function updateUser(payload: Record<string, unknown>) {
  return adminPost<boolean>('/user/update', payload)
}

export interface GeneratePayload {
  email_prefix?: string
  email_suffix: string
  password?: string
  plan_id?: number | null
  expired_at?: number | null
  generate_count?: number
}

/** 单个生成返回 true；批量生成返回 CSV 文本 */
export async function generateUsers(payload: GeneratePayload): Promise<{ kind: 'single' | 'csv'; data: string | boolean }> {
  const response = await http.post(adminPath('/user/generate'), payload, {
    responseType: 'text',
  })
  if (typeof response.data === 'string' && response.data.includes('账号,密码')) {
    return { kind: 'csv', data: response.data }
  }
  const parsed = typeof response.data === 'string' ? JSON.parse(response.data) : response.data
  return { kind: 'single', data: Boolean(parsed?.data) }
}

export function banUsersByFilter(filter: FilterRule[]) {
  return adminPost<boolean>('/user/ban', { filter })
}

export function deleteUser(id: number) {
  return adminPost<boolean>('/user/delUser', { id })
}

export function deleteUsersByFilter(filter: FilterRule[]) {
  return adminPost<boolean>('/user/allDel', { filter })
}

export function resetUserSecret(id: number) {
  return adminPost<boolean>('/user/resetSecret', { id })
}

export function sendUserMail(payload: {
  subject: string
  content: string
  filter?: FilterRule[]
}) {
  return adminPost<boolean>('/user/sendMail', payload)
}

export function dumpUsersCsv(payload: { filter?: FilterRule[] }) {
  return downloadFile(adminPath('/user/dumpCSV'), payload)
}

export function fetchUserStats(params: { user_id: number; current: number; pageSize: number }) {
  return adminGetPage<UserStatRecord>('/stat/getStatUser', params as unknown as Record<string, unknown>)
}
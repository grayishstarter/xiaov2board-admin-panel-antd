import { adminGet, adminPost } from '@/lib/http'
import { cachedRequest, invalidateCache } from '@/lib/cache'
import type { ServerGroup, ServerNode, ServerProtocol, ServerRoute } from '@/types/api'

const GROUPS_CACHE_KEY = 'server-groups'
const ROUTES_CACHE_KEY = 'server-routes'

export function fetchNodes() {
  return adminGet<ServerNode[]>('/server/manage/getNodes')
}

export function fetchGroups(options: { force?: boolean } = {}) {
  return cachedRequest(GROUPS_CACHE_KEY, () => adminGet<ServerGroup[]>('/server/group/fetch'), options)
}

export function fetchRoutes(options: { force?: boolean } = {}) {
  return cachedRequest(ROUTES_CACHE_KEY, () => adminGet<ServerRoute[]>('/server/route/fetch'), options)
}

export async function saveGroup(payload: { id?: number; name: string }) {
  const result = await adminPost<boolean>('/server/group/save', payload)
  invalidateCache(GROUPS_CACHE_KEY)
  return result
}

export async function dropGroup(id: number) {
  const result = await adminPost<boolean>('/server/group/drop', { id })
  invalidateCache(GROUPS_CACHE_KEY)
  return result
}

export async function saveRoute(payload: Record<string, unknown>) {
  const result = await adminPost<boolean>('/server/route/save', payload)
  invalidateCache(ROUTES_CACHE_KEY)
  return result
}

export async function dropRoute(id: number) {
  const result = await adminPost<boolean>('/server/route/drop', { id })
  invalidateCache(ROUTES_CACHE_KEY)
  return result
}

/** getNodes 返回 v2ray，但保存接口是 vmess */
export function protocolEndpoint(type: ServerProtocol | 'v2ray'): ServerProtocol {
  return type === 'v2ray' ? 'vmess' : type
}

export function saveNode(type: ServerProtocol | 'v2ray', payload: Record<string, unknown>) {
  return adminPost<boolean>(`/server/${protocolEndpoint(type)}/save`, payload)
}

export function updateNodeShow(type: ServerProtocol | 'v2ray', id: number, show: number) {
  return adminPost<boolean>(`/server/${protocolEndpoint(type)}/update`, { id, show })
}

export function dropNode(type: ServerProtocol | 'v2ray', id: number) {
  return adminPost<boolean>(`/server/${protocolEndpoint(type)}/drop`, { id })
}

export function copyNode(type: ServerProtocol | 'v2ray', id: number) {
  return adminPost<boolean>(`/server/${protocolEndpoint(type)}/copy`, { id })
}

/**
 * 节点排序接口按协议分组：{ vmess: { [id]: sort }, ... }
 * 一次请求提交全部协议，后端按 sort 全局升序还原顺序。
 */
export function sortNodes(
  groups: Partial<Record<ServerProtocol | 'v2ray', Array<{ id: number; sort: number }>>>,
) {
  const payload: Record<string, Record<string, number>> = {}
  for (const [rawType, entries] of Object.entries(groups)) {
    if (!entries?.length) continue
    const endpoint = protocolEndpoint(rawType as ServerProtocol | 'v2ray')
    payload[endpoint] = Object.fromEntries(entries.map((entry) => [entry.id, entry.sort]))
  }
  return adminPost<boolean>('/server/manage/sort', payload)
}

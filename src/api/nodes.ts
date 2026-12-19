import { adminGet, adminPost } from '@/lib/http'
import type { ServerGroup, ServerNode, ServerProtocol, ServerRoute } from '@/types/api'

export function fetchNodes() {
  return adminGet<ServerNode[]>('/server/manage/getNodes')
}

export function fetchGroups() {
  return adminGet<ServerGroup[]>('/server/group/fetch')
}

export function fetchRoutes() {
  return adminGet<ServerRoute[]>('/server/route/fetch')
}

export function saveGroup(payload: { id?: number; name: string }) {
  return adminPost<boolean>('/server/group/save', payload)
}

export function dropGroup(id: number) {
  return adminPost<boolean>('/server/group/drop', { id })
}

export function saveRoute(payload: Record<string, unknown>) {
  return adminPost<boolean>('/server/route/save', payload)
}

export function dropRoute(id: number) {
  return adminPost<boolean>('/server/route/drop', { id })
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
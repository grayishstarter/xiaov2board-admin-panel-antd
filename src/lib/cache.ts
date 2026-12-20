interface CacheEntry {
  data: unknown
  expiresAt: number
}

interface CachedRequestOptions {
  ttlMs?: number
  /** 手动刷新时强制回源并写入最新缓存 */
  force?: boolean
}

const store = new Map<string, CacheEntry>()
const DEFAULT_TTL_MS = 60_000

/** 前端内存缓存：仅用于套餐、权限组、路由等低频字典数据，避免切页时重复请求 */
export async function cachedRequest<T>(
  key: string,
  loader: () => Promise<T>,
  { ttlMs = DEFAULT_TTL_MS, force = false }: CachedRequestOptions = {},
): Promise<T> {
  if (!force) {
    const hit = store.get(key)
    if (hit && hit.expiresAt > Date.now()) {
      return hit.data as T
    }
  }
  const data = await loader()
  store.set(key, { data, expiresAt: Date.now() + ttlMs })
  return data
}

/** 清理指定前缀缓存；不传前缀时清空全部 */
export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    store.clear()
    return
  }
  for (const key of [...store.keys()]) {
    if (key.startsWith(prefix)) store.delete(key)
  }
}

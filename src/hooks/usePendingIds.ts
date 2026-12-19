import { useCallback, useRef, useState } from 'react'

/** 管理行级异步操作的 pending 标识集合，同时提供同步判重，避免连续点击重复提交 */
export function usePendingIds<T>() {
  const [pendingIds, setPendingIds] = useState<Set<T>>(() => new Set())
  const pendingRef = useRef<Set<T>>(pendingIds)

  const setPending = useCallback((id: T, pending: boolean) => {
    const current = pendingRef.current
    if (pending ? current.has(id) : !current.has(id)) return
    const next = new Set(current)
    if (pending) next.add(id)
    else next.delete(id)
    pendingRef.current = next
    setPendingIds(next)
  }, [])

  const isPending = useCallback((id: T) => pendingRef.current.has(id), [])

  return { pendingIds, isPending, setPending }
}

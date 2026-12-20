import { useCallback, useEffect, useRef, useState } from 'react'

interface PollingOptions {
  enabled?: boolean
  /** 启用时是否立即执行一次（页面已有首屏请求时设为 false） */
  immediate?: boolean
}

interface PollingResult {
  lastUpdatedAt: number | null
  failing: boolean
  refresh: () => void
}

/**
 * 后台轮询：页面隐藏时暂停，窗口重新聚焦 / 网络恢复时立即刷新，
 * 连续失败按指数退避重试。
 */
export function usePolling(
  task: () => Promise<unknown>,
  intervalMs: number,
  { enabled = true, immediate = false }: PollingOptions = {},
): PollingResult {
  const taskRef = useRef(task)
  taskRef.current = task
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled

  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null)
  const [failing, setFailing] = useState(false)
  const runningRef = useRef(false)
  const failuresRef = useRef(0)
  const timerRef = useRef<number | null>(null)
  const scheduleRef = useRef<(delay?: number) => void>(() => {})
  const runRef = useRef<(auto: boolean) => Promise<void>>(async () => {})

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const schedule = useCallback(
    (delay?: number) => {
      clearTimer()
      if (!enabledRef.current) return
      const backoff =
        failuresRef.current > 0
          ? Math.min(intervalMs * 2 ** failuresRef.current, 300_000)
          : intervalMs
      timerRef.current = window.setTimeout(
        () => {
          timerRef.current = null
          void runRef.current(true)
        },
        delay ?? backoff,
      )
    },
    [clearTimer, intervalMs],
  )

  const run = useCallback(
    async (auto: boolean) => {
      if (!enabledRef.current) return
      if (runningRef.current) return
      if (auto && document.hidden) {
        schedule()
        return
      }
      clearTimer()
      runningRef.current = true
      try {
        await taskRef.current()
        failuresRef.current = 0
        setFailing(false)
        setLastUpdatedAt(Date.now())
      } catch {
        failuresRef.current = Math.min(failuresRef.current + 1, 4)
        setFailing(true)
      } finally {
        runningRef.current = false
        schedule()
      }
    },
    [clearTimer, schedule],
  )

  scheduleRef.current = schedule
  runRef.current = run

  useEffect(() => {
    enabledRef.current = enabled
    if (!enabled) {
      clearTimer()
      return
    }
    failuresRef.current = 0
    setFailing(false)
    const refreshWhenVisible = () => {
      if (!document.hidden) void runRef.current(false)
    }
    document.addEventListener('visibilitychange', refreshWhenVisible)
    window.addEventListener('focus', refreshWhenVisible)
    window.addEventListener('online', refreshWhenVisible)
    if (immediate) void runRef.current(false)
    scheduleRef.current()
    return () => {
      clearTimer()
      document.removeEventListener('visibilitychange', refreshWhenVisible)
      window.removeEventListener('focus', refreshWhenVisible)
      window.removeEventListener('online', refreshWhenVisible)
    }
  }, [clearTimer, enabled, immediate])

  const refresh = useCallback(() => {
    void runRef.current(false)
  }, [])

  return { lastUpdatedAt, failing, refresh }
}

import { useCallback, useEffect, useRef, useState } from 'react'

/** 轮询任务触发来源：用于区分首屏加载、手动刷新与后台静默刷新 */
export type PollingTrigger = 'initial' | 'manual' | 'auto' | 'event'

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
 * 连续失败按指数退避重试。任务回调会收到触发来源，页面可据此决定是否显示刷新遮罩。
 */
export function usePolling(
  task: (trigger: PollingTrigger) => Promise<unknown>,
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
  const pendingManualRef = useRef(false)
  const failuresRef = useRef(0)
  const timerRef = useRef<number | null>(null)
  const aliveRef = useRef(false)
  const scheduleRef = useRef<(delay?: number) => void>(() => {})
  const runRef = useRef<(trigger: PollingTrigger) => Promise<void>>(async () => {})

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const schedule = useCallback(
    (delay?: number) => {
      clearTimer()
      if (!aliveRef.current || !enabledRef.current) return
      const backoff =
        failuresRef.current > 0
          ? Math.min(intervalMs * 2 ** failuresRef.current, 300_000)
          : intervalMs
      timerRef.current = window.setTimeout(
        () => {
          timerRef.current = null
          void runRef.current('auto')
        },
        delay ?? backoff,
      )
    },
    [clearTimer, intervalMs],
  )

  const run = useCallback(
    async (trigger: PollingTrigger) => {
      if (!aliveRef.current || !enabledRef.current) return
      if (runningRef.current) {
        // 后台轮询进行中点击手动刷新时排队执行，避免静默丢弃用户操作
        if (trigger === 'manual') pendingManualRef.current = true
        return
      }
      if (trigger === 'auto' && document.hidden) {
        schedule()
        return
      }
      clearTimer()
      runningRef.current = true
      try {
        await taskRef.current(trigger)
        if (!aliveRef.current) return
        failuresRef.current = 0
        setFailing(false)
        setLastUpdatedAt(Date.now())
      } catch {
        if (!aliveRef.current) return
        failuresRef.current = Math.min(failuresRef.current + 1, 4)
        setFailing(true)
      } finally {
        runningRef.current = false
        if (!aliveRef.current || !enabledRef.current) return
        if (pendingManualRef.current) {
          pendingManualRef.current = false
          void runRef.current('manual')
        } else {
          schedule()
        }
      }
    },
    [clearTimer, schedule],
  )

  scheduleRef.current = schedule
  runRef.current = run

  useEffect(() => {
    aliveRef.current = true
    enabledRef.current = enabled
    if (!enabled) {
      clearTimer()
      return () => {
        aliveRef.current = false
        clearTimer()
      }
    }
    failuresRef.current = 0
    setFailing(false)
    const refreshWhenVisible = () => {
      if (!document.hidden) void runRef.current('event')
    }
    document.addEventListener('visibilitychange', refreshWhenVisible)
    window.addEventListener('focus', refreshWhenVisible)
    window.addEventListener('online', refreshWhenVisible)
    if (immediate) void runRef.current('initial')
    scheduleRef.current()
    return () => {
      aliveRef.current = false
      clearTimer()
      document.removeEventListener('visibilitychange', refreshWhenVisible)
      window.removeEventListener('focus', refreshWhenVisible)
      window.removeEventListener('online', refreshWhenVisible)
    }
  }, [clearTimer, enabled, immediate])

  const refresh = useCallback(() => {
    void runRef.current('manual')
  }, [])

  return { lastUpdatedAt, failing, refresh }
}

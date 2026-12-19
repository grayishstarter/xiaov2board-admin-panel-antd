import { useCallback, useEffect, useRef, useState } from 'react'

/** 管理复制成功反馈：记录最近复制的对象，并在指定时长后自动复位 */
export function useCopyFeedback<T = string>(duration = 1500) {
  const [copiedKey, setCopiedKey] = useState<T | null>(null)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  const markCopied = useCallback(
    (key: T) => {
      setCopiedKey(key)
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => {
        setCopiedKey(null)
        timerRef.current = null
      }, duration)
    },
    [duration],
  )

  return { copiedKey, markCopied }
}

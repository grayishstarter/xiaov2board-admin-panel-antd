import { createContext, use, useCallback, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { applyThemePalette, type ThemeMode } from './palette'

export type { ThemeMode }

interface ThemeContextValue {
  mode: ThemeMode
  toggle: () => void
  setMode: (mode: ThemeMode) => void
}

const STORAGE_KEY = 'admin-theme'
/** 原版后台使用 localStorage["dark_mode"] = "1" 表示深色模式，保持键名兼容 */
const LEGACY_DARK_KEY = 'dark_mode'

const ThemeContext = createContext<ThemeContextValue | null>(null)

function readInitialMode(): ThemeMode {
  try {
    const legacy = localStorage.getItem(LEGACY_DARK_KEY)
    if (legacy === '1') return 'dark'
    if (legacy === '0') return 'light'
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // 忽略存储异常
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark'
  }
  return 'light'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(readInitialMode)

  useLayoutEffect(() => {
    applyThemePalette(mode)
    try {
      localStorage.setItem(STORAGE_KEY, mode)
      localStorage.setItem(LEGACY_DARK_KEY, mode === 'dark' ? '1' : '0')
    } catch {
      // 忽略存储异常
    }
  }, [mode])

  const setMode = useCallback((next: ThemeMode) => setModeState(next), [])
  const toggle = useCallback(() => setModeState((prev) => (prev === 'dark' ? 'light' : 'dark')), [])

  const value = useMemo(() => ({ mode, toggle, setMode }), [mode, toggle, setMode])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useThemeMode() {
  const context = use(ThemeContext)
  if (!context) throw new Error('useThemeMode 必须在 ThemeProvider 内使用')
  return context
}

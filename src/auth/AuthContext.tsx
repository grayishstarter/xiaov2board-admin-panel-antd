import {
  createContext,
  useCallback,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { App as AntdApp } from 'antd'
import { checkLogin, fetchUserInfo, login as loginApi } from '@/api/auth'
import { UNAUTHORIZED_EVENT, getToken, setToken } from '@/lib/http'
import type { LoginPayload, UserInfo } from '@/types/api'

interface AuthContextValue {
  token: string | null
  user: UserInfo | null
  isAdmin: boolean
  initialized: boolean
  loading: boolean
  isAuthenticated: boolean
  email: string
  displayName: string
  login: (payload: LoginPayload) => Promise<void>
  restore: () => Promise<boolean>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { message } = AntdApp.useApp()
  const [token, setTokenState] = useState<string | null>(() => getToken())
  const [user, setUser] = useState<UserInfo | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [initialized, setInitialized] = useState(false)
  const [loading, setLoading] = useState(false)
  const restoringRef = useRef<Promise<boolean> | null>(null)

  const loadUserInfo = useCallback(async () => {
    const info = await fetchUserInfo()
    setUser(info)
    return info
  }, [])

  const restore = useCallback(async () => {
    if (initialized) return Boolean(getToken()) && isAdmin
    if (restoringRef.current) return restoringRef.current

    const task = (async () => {
      const current = getToken()
      setTokenState(current)
      if (!current) {
        setInitialized(true)
        return false
      }
      try {
        const data = await checkLogin()
        if (data?.is_login && data?.is_admin) {
          setIsAdmin(true)
          await loadUserInfo()
          setInitialized(true)
          return true
        }
        setIsAdmin(false)
      } catch {
        setIsAdmin(false)
      }
      setInitialized(true)
      return false
    })()

    restoringRef.current = task
    try {
      return await task
    } finally {
      restoringRef.current = null
    }
  }, [initialized, isAdmin, loadUserInfo])

  const login = useCallback(
    async (payload: LoginPayload) => {
      setLoading(true)
      try {
        const data = await loginApi(payload)
        if (!data?.is_admin) {
          throw new Error('该账号不是管理员，无法进入后台')
        }
        setToken(data.auth_data)
        setTokenState(data.auth_data)
        setIsAdmin(true)
        await loadUserInfo()
        setInitialized(true)
      } finally {
        setLoading(false)
      }
    },
    [loadUserInfo],
  )

  const logout = useCallback(() => {
    setToken(null)
    setTokenState(null)
    setUser(null)
    setIsAdmin(false)
    setInitialized(true)
  }, [])

  useEffect(() => {
    const onUnauthorized = () => {
      setTokenState(null)
      setUser(null)
      setIsAdmin(false)
      message.warning('登录状态已失效，请重新登录')
    }
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
  }, [message])

  const value = useMemo<AuthContextValue>(() => {
    const email = user?.email || ''
    return {
      token,
      user,
      isAdmin,
      initialized,
      loading,
      isAuthenticated: Boolean(token) && isAdmin,
      email,
      displayName: email.split('@')[0] || '管理员',
      login,
      restore,
      logout,
    }
  }, [token, user, isAdmin, initialized, loading, login, restore, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = use(AuthContext)
  if (!context) throw new Error('useAuth 必须在 AuthProvider 内使用')
  return context
}

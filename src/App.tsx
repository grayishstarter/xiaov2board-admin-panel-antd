import { lazy, Suspense, useEffect, useMemo, type ReactNode } from 'react'
import {
  HashRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router'
import { App as AntdApp, ConfigProvider, Flex, Skeleton, Spin } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import { AuthProvider, useAuth } from '@/auth/AuthContext'
import { ThemeProvider, useThemeMode } from '@/theme/ThemeContext'
import { getAntdTheme } from '@/theme/palette'
import AppErrorBoundary from '@/components/AppErrorBoundary'
import AppLayout from '@/layout/AppLayout'
import LoginPage from '@/pages/LoginPage'
import NotFoundPage from '@/pages/NotFoundPage'
const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const UsersPage = lazy(() => import('@/pages/UsersPage'))
const OrdersPage = lazy(() => import('@/pages/OrdersPage'))
const NodesPage = lazy(() => import('@/pages/NodesPage'))
const PlansPage = lazy(() => import('@/pages/PlansPage'))
const CouponsPage = lazy(() => import('@/pages/CouponsPage'))
const GiftcardsPage = lazy(() => import('@/pages/GiftcardsPage'))
const ServerGroupsPage = lazy(() => import('@/pages/ServerGroupsPage'))
const ServerRoutesPage = lazy(() => import('@/pages/ServerRoutesPage'))
const NoticesPage = lazy(() => import('@/pages/NoticesPage'))
const TicketsPage = lazy(() => import('@/pages/TicketsPage'))
const KnowledgePage = lazy(() => import('@/pages/KnowledgePage'))
const QueuePage = lazy(() => import('@/pages/QueuePage'))
const SystemConfigPage = lazy(() => import('@/pages/SystemConfigPage'))
const PaymentConfigPage = lazy(() => import('@/pages/PaymentConfigPage'))
const ThemeConfigPage = lazy(() => import('@/pages/ThemeConfigPage'))

function RouteLoadingSkeleton() {
  return (
    <div className="v2-block" aria-busy="true" aria-label="页面加载中">
      <div className="v2-block-toolbar">
        <Skeleton.Input active size="small" style={{ width: 132, height: 32 }} />
        <Skeleton.Input active size="small" style={{ width: 76, height: 32 }} />
        <div className="v2-block-toolbar-right">
          <Skeleton.Input active size="small" style={{ width: 88, height: 32 }} />
        </div>
      </div>
      <div className="v2-block-content">
        <Skeleton active title={{ width: '32%' }} paragraph={{ rows: 6 }} />
      </div>
    </div>
  )
}

function lazyPage(node: ReactNode) {
  return (
    <AppErrorBoundary>
      <Suspense fallback={<RouteLoadingSkeleton />}>{node}</Suspense>
    </AppErrorBoundary>
  )
}

function ProtectedRoute() {
  const location = useLocation()
  const auth = useAuth()

  useEffect(() => {
    void auth.restore()
    // 只在挂载时触发会话恢复
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!auth.initialized) {
    return (
      <Flex align="center" justify="center" gap={12} style={{ minHeight: '100vh' }}>
        <Spin size="large" />
        <span>正在加载数据…</span>
      </Flex>
    )
  }

  if (!auth.isAuthenticated) {
    const redirect = `${location.pathname}${location.search}`
    const search =
      redirect && redirect !== '/' ? `?redirect=${encodeURIComponent(redirect)}` : ''
    return <Navigate to={`/login${search}`} replace />
  }

  return <Outlet />
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={lazyPage(<DashboardPage />)} />
          <Route path="users" element={lazyPage(<UsersPage />)} />
          <Route path="orders" element={lazyPage(<OrdersPage />)} />
          <Route path="nodes" element={lazyPage(<NodesPage />)} />
          <Route path="plans" element={lazyPage(<PlansPage />)} />
          <Route path="coupons" element={lazyPage(<CouponsPage />)} />
          <Route path="giftcards" element={lazyPage(<GiftcardsPage />)} />
          <Route path="server/group" element={lazyPage(<ServerGroupsPage />)} />
          <Route path="server/route" element={lazyPage(<ServerRoutesPage />)} />
          <Route path="notices" element={lazyPage(<NoticesPage />)} />
          <Route path="tickets" element={lazyPage(<TicketsPage />)} />
          <Route path="knowledge" element={lazyPage(<KnowledgePage />)} />
          <Route path="queue" element={lazyPage(<QueuePage />)} />
          <Route path="settings" element={<Navigate to="/settings/system" replace />} />
          <Route path="settings/system" element={lazyPage(<SystemConfigPage />)} />
          <Route path="settings/payment" element={lazyPage(<PaymentConfigPage />)} />
          <Route path="settings/theme" element={lazyPage(<ThemeConfigPage />)} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

function ThemedApp() {
  const { mode } = useThemeMode()
  const themeConfig = useMemo(() => getAntdTheme(mode), [mode])
  return (
    <ConfigProvider locale={zhCN} theme={themeConfig}>
      <AntdApp>
        <HashRouter>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </HashRouter>
      </AntdApp>
    </ConfigProvider>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <ThemedApp />
    </ThemeProvider>
  )
}

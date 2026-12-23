import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { App as AntdApp, Dropdown, Grid, Tooltip, type MenuProps } from 'antd'
import {
  SunOutlined,
  DownOutlined,
  InfoCircleOutlined,
  LogoutOutlined,
  MenuOutlined,
  MoonOutlined,
  SearchOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { useAuth } from '@/auth/AuthContext'
import { useThemeMode } from '@/theme/ThemeContext'
import CommandPalette from '@/components/CommandPalette'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { getRuntimeConfig, isRuntimeConfigured } from '@/lib/runtime'
import { findNavGroupLabel, findNavItem, navGroups } from './nav'

const isMacPlatform =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent || '')
const searchShortcut = isMacPlatform ? '⌘ K' : 'Ctrl K'

export default function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { message } = AntdApp.useApp()
  const { mode, toggle } = useThemeMode()
  const { email, displayName, logout } = useAuth()
  const online = useOnlineStatus()
  const runtime = getRuntimeConfig()
  const screens = Grid.useBreakpoint()
  const isMobileNav = !(screens.lg ?? window.innerWidth >= 992)
  const sidebarRef = useRef<HTMLElement>(null)
  const menuToggleRef = useRef<HTMLButtonElement>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [logoFailed, setLogoFailed] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)

  const current = findNavItem(location.pathname)
  const pageTitle = current?.title || '控制台'
  const groupLabel = findNavGroupLabel(location.pathname)
  const brandLetter = (runtime.title || 'V').trim().charAt(0).toUpperCase()
  const showLogo = Boolean(runtime.logo) && !logoFailed
  const accountName = displayName || email || '管理员'
  const avatarLetter = (accountName || 'A').trim().charAt(0).toUpperCase()

  useEffect(() => {
    document.title = `${pageTitle} - ${runtime.title}`
  }, [pageTitle, runtime.title])

  const closeSidebar = useCallback(() => {
    setSidebarOpen(false)
    if (window.matchMedia('(max-width: 991.98px)').matches) {
      window.requestAnimationFrame(() => menuToggleRef.current?.focus())
    }
  }, [])

  useEffect(() => {
    const focusInsideSidebar = Boolean(sidebarRef.current?.contains(document.activeElement))
    setSidebarOpen(false)
    if (
      focusInsideSidebar &&
      window.matchMedia('(max-width: 991.98px)').matches
    ) {
      window.requestAnimationFrame(() => menuToggleRef.current?.focus())
    }
    window.scrollTo(0, 0)
  }, [location.pathname])

  useEffect(() => {
    if (!sidebarOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      closeSidebar()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [sidebarOpen, closeSidebar])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    if (!sidebarOpen) return
    const media = window.matchMedia('(max-width: 991.98px)')
    if (!media.matches) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleMediaChange = () => {
      if (!media.matches) setSidebarOpen(false)
    }
    media.addEventListener('change', handleMediaChange)
    return () => {
      document.body.style.overflow = previousOverflow
      media.removeEventListener('change', handleMediaChange)
    }
  }, [sidebarOpen])

  const handleLogout = () => {
    logout()
    message.success('已退出登录')
    navigate('/login', { replace: true })
  }

  const userMenu: MenuProps['items'] = [
    {
      key: 'email',
      icon: <UserOutlined />,
      label: email || '管理员',
      disabled: true,
    },
    {
      key: 'version',
      icon: <InfoCircleOutlined />,
      label: `版本 v${runtime.version || '1.7.5'}`,
      disabled: true,
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
    },
  ]

  return (
    <div
      id="page-container"
      className={`v2-page-container${sidebarOpen ? ' v2-sidebar-open' : ''}`}
    >
      <a
        className="v2-skip-link"
        href="#main-container"
        onClick={(event) => {
          event.preventDefault()
          const main = document.getElementById('main-container')
          main?.focus()
          main?.scrollIntoView()
        }}
      >
        跳到主内容
      </a>
      <nav
        id="sidebar"
        ref={sidebarRef}
        aria-label="后台导航"
        inert={isMobileNav && !sidebarOpen}
      >
        <div className="v2-sidebar-brand">
          {showLogo ? (
            <img
              className="v2-sidebar-logo"
              src={runtime.logo || ''}
              alt={runtime.title}
              onError={() => setLogoFailed(true)}
            />
          ) : (
            <>
              <span className="v2-brand-mark" aria-hidden="true">
                {brandLetter}
              </span>
              <span className="v2-sidebar-title">{runtime.title}</span>
            </>
          )}
        </div>
        <div className="v2-sidebar-content">
          <ul className="v2-nav-main">
            {navGroups.map((group, groupIndex) => (
              <li key={`${group.label}-${groupIndex}`} className="v2-nav-group">
                {group.label ? <div className="v2-nav-heading">{group.label}</div> : null}
                <ul className="v2-nav-list">
                  {group.items.map((item) => (
                    <li key={item.path} className="v2-nav-item">
                      <NavLink
                        to={item.path}
                        className={({ isActive }) =>
                          `v2-nav-link${isActive ? ' active' : ''}`
                        }
                      >
                        <span className="v2-nav-link-icon">{item.icon}</span>
                        <span className="v2-nav-link-name">{item.title}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <button
        type="button"
        className="v2-nav-mask"
        aria-label="关闭导航"
        inert={!sidebarOpen}
        tabIndex={sidebarOpen ? 0 : -1}
        onClick={closeSidebar}
      />

      <header id="page-header">
        <div className="v2-header-inner">
          <button
            ref={menuToggleRef}
            type="button"
            className="v2-header-btn v2-mobile-toggle"
            aria-label={sidebarOpen ? '关闭导航' : '打开导航'}
            aria-expanded={sidebarOpen}
            aria-controls="sidebar"
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <MenuOutlined />
          </button>

          <div className="v2-container-heading">
            {groupLabel ? <span className="v2-container-group">{groupLabel}</span> : null}
            {groupLabel ? (
              <span className="v2-container-slash" aria-hidden="true">
                /
              </span>
            ) : null}
            <h1 className="v2-container-title">{pageTitle}</h1>
          </div>

          <div className="v2-header-actions">
            <button
              type="button"
              className="v2-header-search"
              onClick={() => setCommandOpen(true)}
              aria-label="搜索页面"
            >
              <SearchOutlined />
              <span className="v2-header-search-text">搜索页面</span>
              <kbd className="v2-header-search-kbd">{searchShortcut}</kbd>
            </button>

            <Tooltip
              title={
                mode === 'dark'
                  ? '当前为深色模式，点击切换到浅色模式'
                  : '当前为浅色模式，点击切换到深色模式'
              }
            >
              <button
                type="button"
                className="v2-header-btn"
                aria-label={
                  mode === 'dark'
                    ? '当前为深色模式，点击切换到浅色模式'
                    : '当前为浅色模式，点击切换到深色模式'
                }
                onClick={toggle}
              >
                {mode === 'dark' ? <MoonOutlined /> : <SunOutlined />}
              </button>
            </Tooltip>

            <Dropdown
              trigger={['click']}
              placement="bottomRight"
              menu={{
                items: userMenu,
                onClick: ({ key }) => {
                  if (key === 'logout') handleLogout()
                },
              }}
            >
              <button type="button" className="v2-header-btn v2-user-btn">
                <span className="v2-user-avatar" aria-hidden="true">
                  {avatarLetter}
                </span>
                <span className="v2-user-name">{accountName}</span>
                <DownOutlined style={{ fontSize: 10 }} />
              </button>
            </Dropdown>
          </div>
        </div>
      </header>

      <main id="main-container" tabIndex={-1} inert={isMobileNav && sidebarOpen}>
        <div className="v2-main-padding">
          {!online ? (
            <div className="v2-alert v2-alert-warning" role="status">
              当前网络已断开，页面数据可能不是最新；恢复连接后会自动重试刷新。
            </div>
          ) : null}
          {!isRuntimeConfigured() ? (
            <div className="v2-alert v2-alert-warning" style={{ marginBottom: 20 }}>
              未找到后台路径配置，请检查后台模板注入的 window.settings.secure_path。
            </div>
          ) : null}
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </div>
      </main>

      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
    </div>
  )
}

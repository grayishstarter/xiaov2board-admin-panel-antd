import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { App as AntdApp, Dropdown, Tooltip, type MenuProps } from 'antd'
import {
  SunOutlined,
  DownOutlined,
  LogoutOutlined,
  MenuOutlined,
  MoonOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { useAuth } from '@/auth/AuthContext'
import { useThemeMode } from '@/theme/ThemeContext'
import { getRuntimeConfig, isRuntimeConfigured } from '@/lib/runtime'
import { findNavItem, navGroups } from './nav'

export default function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { message } = AntdApp.useApp()
  const { mode, toggle } = useThemeMode()
  const { email, logout } = useAuth()
  const runtime = getRuntimeConfig()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const current = findNavItem(location.pathname)
  const pageTitle = current?.title || '控制台'

  useEffect(() => {
    document.title = `${pageTitle} - ${runtime.title}`
  }, [pageTitle, runtime.title])

  useEffect(() => {
    setSidebarOpen(false)
    window.scrollTo(0, 0)
  }, [location.pathname])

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
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '登出',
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
      <nav id="sidebar" aria-label="后台导航">
        <div className="v2-sidebar-brand">
          <span className="v2-sidebar-title">{runtime.title}</span>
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
        <div className="v2-copyright">
          {runtime.title} v{runtime.version || '1.7.5'}
        </div>
      </nav>

      <button
        type="button"
        className="v2-nav-mask"
        aria-label="关闭导航"
        aria-hidden={!sidebarOpen}
        tabIndex={sidebarOpen ? 0 : -1}
        onClick={() => setSidebarOpen(false)}
      />

      <header id="page-header">
        <div className="v2-header-inner">
          <button
            type="button"
            className="v2-header-btn v2-mobile-toggle"
            aria-label="打开导航"
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <MenuOutlined />
          </button>

          <h1 className="v2-container-title">{pageTitle}</h1>

          <div className="v2-header-actions">
            <Tooltip title={mode === 'dark' ? '当前为深色模式，点击切换为浅色模式' : '当前为浅色模式，点击切换为深色模式'}>
              <button
                type="button"
                className="v2-header-btn"
                aria-label="切换深浅色"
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
                <UserOutlined />
                <span className="v2-user-email">{email || '管理员'}</span>
                <DownOutlined style={{ fontSize: 10 }} />
              </button>
            </Dropdown>
          </div>
        </div>
      </header>

      <main id="main-container" tabIndex={-1}>
        <div className="v2-main-padding">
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
    </div>
  )
}

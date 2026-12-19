export type AdminThemeColor = 'default' | 'black' | 'darkblue' | 'green'

export interface RuntimeTheme {
  sidebar: 'light' | 'dark'
  header: 'light' | 'dark'
  color: AdminThemeColor
}

export interface RuntimeConfig {
  title: string
  securePath: string
  logo: string | null
  version: string
  appUrl: string | null
  backgroundUrl: string | null
  theme: RuntimeTheme
}

interface LegacySettings {
  title?: string
  host?: string
  logo?: string | null
  version?: string
  secure_path?: string
  app_url?: string | null
  background_url?: string | null
  theme?: {
    sidebar?: string
    header?: string
    color?: string
  }
}

declare global {
  interface Window {
    __ADMIN_CONFIG__?: Partial<RuntimeConfig>
    /** 原版 admin.blade.php 注入的 window.settings，用于替换原版后台时直接读取配置 */
    settings?: LegacySettings
  }
}

const fallback: RuntimeConfig = {
  title: 'V2Board',
  securePath: import.meta.env.VITE_SECURE_PATH || '',
  logo: null,
  version: '',
  appUrl: null,
  backgroundUrl: null,
  theme: { sidebar: 'light', header: 'dark', color: 'default' },
}

const VALID_COLORS: AdminThemeColor[] = ['default', 'black', 'darkblue', 'green']

function normalizeTheme(raw?: { sidebar?: string; header?: string; color?: string } | null): RuntimeTheme {
  const color = VALID_COLORS.includes(raw?.color as AdminThemeColor)
    ? (raw?.color as AdminThemeColor)
    : 'default'
  return {
    sidebar: raw?.sidebar === 'dark' ? 'dark' : 'light',
    header: raw?.header === 'light' ? 'light' : 'dark',
    color,
  }
}

let cached: RuntimeConfig = { ...fallback }

function normalize(
  raw:
    | (Omit<Partial<RuntimeConfig>, 'theme'> & {
        theme?: { sidebar?: string; header?: string; color?: string }
      })
    | null
    | undefined,
): RuntimeConfig {
  return {
    title: raw?.title || fallback.title,
    securePath: (raw?.securePath || '').replace(/^\/+|\/+$/g, ''),
    logo: raw?.logo || null,
    version: raw?.version || '',
    appUrl: raw?.appUrl || null,
    backgroundUrl: raw?.backgroundUrl || null,
    theme: normalizeTheme(raw?.theme),
  }
}

/**
 * 优先级：PHP 入口注入的 window.__ADMIN_CONFIG__ → 原版模板的 window.settings
 * → 同目录 runtime-config.json → 开发环境变量。
 */
export async function loadRuntimeConfig(): Promise<RuntimeConfig> {
  if (window.__ADMIN_CONFIG__) {
    cached = normalize(window.__ADMIN_CONFIG__)
    return cached
  }

  if (window.settings?.secure_path) {
    cached = normalize({
      title: window.settings.title,
      securePath: window.settings.secure_path,
      logo: window.settings.logo,
      version: window.settings.version,
      appUrl: window.settings.app_url,
      backgroundUrl: window.settings.background_url,
      theme: window.settings.theme,
    })
    return cached
  }

  try {
    const response = await fetch('./runtime-config.json', { cache: 'no-store' })
    if (response.ok) {
      const data = (await response.json()) as Partial<RuntimeConfig>
      if (data.securePath) {
        cached = normalize(data)
        return cached
      }
    }
  } catch {
    // 本地开发没有 runtime-config.json 时使用环境变量兜底
  }

  cached = normalize(fallback)
  return cached
}

export function getRuntimeConfig(): RuntimeConfig {
  return cached
}

/** 后台管理接口路径：/api/v1/{securePath}/... */
export function adminPath(path: string): string {
  const prefix = cached.securePath ? `/${cached.securePath}` : ''
  return `${prefix}${path.startsWith('/') ? path : `/${path}`}`
}

export function isRuntimeConfigured(): boolean {
  return Boolean(cached.securePath)
}
export const THEME_PALETTES: Record<AdminThemeColor, { primary: string; primaryHover: string }> = {
  default: { primary: '#0665d0', primaryHover: '#0557b2' },
  black: { primary: '#343a40', primaryHover: '#23272b' },
  darkblue: { primary: '#3b5998', primaryHover: '#2d4373' },
  green: { primary: '#319795', primaryHover: '#2a807e' },
}

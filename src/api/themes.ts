import { adminGet, adminPost } from '@/lib/http'
import type { ThemeList } from '@/types/api'

export function fetchThemes() {
  return adminGet<ThemeList>('/theme/getThemes')
}

export function fetchThemeConfig(name: string) {
  return adminPost<Record<string, unknown>>('/theme/getThemeConfig', { name })
}

export function saveThemeConfig(payload: { name: string; config: Record<string, unknown> }) {
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload.config))))
  return adminPost<Record<string, unknown>>('/theme/saveThemeConfig', {
    name: payload.name,
    config: encoded,
  })
}

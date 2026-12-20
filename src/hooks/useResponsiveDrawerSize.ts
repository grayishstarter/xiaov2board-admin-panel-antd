import { Grid } from 'antd'

export type DrawerSizeKind = 'filter' | 'form' | 'detail'

interface DrawerBreakpointSize {
  /** 768–1199px：平板 / 小屏笔记本 */
  md: number
  /** 1200–1599px：常规桌面 */
  xl: number
  /** ≥1600px：宽屏，使用固定像素上限，避免被百分比拉宽 */
  xxl: number
}

/** 响应式抽屉宽度分档：移动端全屏，桌面端按内容类型使用固定像素上限 */
export const DRAWER_SIZES: Record<DrawerSizeKind, DrawerBreakpointSize> = {
  filter: { md: 400, xl: 420, xxl: 440 },
  form: { md: 480, xl: 520, xxl: 560 },
  detail: { md: 480, xl: 520, xxl: 560 },
}

/**
 * 按视口断点返回抽屉宽度。
 * 小于 768px 时返回 `100%` 全屏，其余断点使用固定像素，大屏下不再线性变宽。
 */
export function useResponsiveDrawerSize(kind: DrawerSizeKind = 'form'): number | '100%' {
  const screens = Grid.useBreakpoint()
  const size = DRAWER_SIZES[kind]

  if (typeof window === 'undefined') return size.xl

  const viewport = window.innerWidth
  const md = screens.md ?? viewport >= 768
  if (!md) return '100%'
  const xxl = screens.xxl ?? viewport >= 1600
  if (xxl) return size.xxl
  const xl = screens.xl ?? viewport >= 1200
  if (xl) return size.xl
  return size.md
}

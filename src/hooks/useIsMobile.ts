import { Grid } from 'antd'

/** 判断当前视口是否小于 md 断点（768px），列表页据此切换移动端卡片布局 */
export function useIsMobile(): boolean {
  const screens = Grid.useBreakpoint()
  if (typeof window === 'undefined') return false
  return !(screens.md ?? window.innerWidth >= 768)
}

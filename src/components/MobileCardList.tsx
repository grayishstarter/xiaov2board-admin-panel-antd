import type { CSSProperties, ReactNode } from 'react'
import PanelBusy from '@/components/PanelBusy'

interface MobileCardListProps {
  busy?: boolean
  tip?: string
  className?: string
  style?: CSSProperties
  children: ReactNode
}

/** 移动端卡片列表容器：已有数据加载时显示面板遮罩，避免缺少刷新/分页中间态 */
export default function MobileCardList({
  busy = false,
  tip = '正在加载…',
  className,
  style,
  children,
}: MobileCardListProps) {
  const classes = ['v2-mobile-list', className].filter(Boolean).join(' ')
  return (
    <PanelBusy busy={busy} tip={tip} className={classes} style={style}>
      {children}
    </PanelBusy>
  )
}

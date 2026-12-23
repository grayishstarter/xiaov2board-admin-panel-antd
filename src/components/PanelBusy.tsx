import type { CSSProperties, ReactNode } from 'react'
import { Spin } from 'antd'

interface PanelBusyProps {
  busy: boolean
  tip?: string
  className?: string
  style?: CSSProperties
  children: ReactNode
}

/**
 * 已有数据时的面板级刷新遮罩：保留原内容 DOM（避免表单失焦或骨架闪烁），
 * 仅在手动刷新期间覆盖半透明加载层。
 */
export default function PanelBusy({ busy, tip = '刷新中…', className, style, children }: PanelBusyProps) {
  const classes = ['v2-panel-busy', busy ? 'is-busy' : '', className].filter(Boolean).join(' ')
  return (
    <div className={classes} style={style} aria-busy={busy}>
      {children}
      {busy ? (
        <div className="v2-panel-busy-mask" role="status" aria-live="polite">
          <Spin />
          <span>{tip}</span>
        </div>
      ) : null}
    </div>
  )
}

import type { CSSProperties, ReactNode } from 'react'

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

interface StatusTagProps {
  tone?: StatusTone
  children: ReactNode
  /** 是否显示状态圆点，级别/角色等静态标签可关闭 */
  dot?: boolean
  /** 去掉底色与边框，仅保留语义文字色 */
  plain?: boolean
  className?: string
  style?: CSSProperties
}

/** 全站统一的状态标签：语义色、统一高度/圆角/字重，替代 Ant Design 彩虹 Tag 与 Badge 混用 */
export default function StatusTag({
  tone = 'neutral',
  children,
  dot = true,
  plain = false,
  className,
  style,
}: StatusTagProps) {
  return (
    <span
      className={`v2-status v2-status-${tone}${plain ? ' v2-status-plain' : ''}${className ? ` ${className}` : ''}`}
      style={style}
    >
      {dot ? <span className="v2-status-dot" aria-hidden="true" /> : null}
      <span className="v2-status-text">{children}</span>
    </span>
  )
}

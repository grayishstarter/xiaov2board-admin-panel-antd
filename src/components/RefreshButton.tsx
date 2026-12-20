import { Button } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'

interface RefreshButtonProps {
  loading: boolean
  onClick: () => void
  disabled?: boolean
  size?: 'small' | 'middle' | 'large'
  children?: string
}

/** 统一的页面刷新按钮：加载中旋转图标并禁用，避免重复触发 */
export default function RefreshButton({
  loading,
  onClick,
  disabled = false,
  size,
  children = '刷新',
}: RefreshButtonProps) {
  return (
    <Button
      size={size}
      icon={<ReloadOutlined spin={loading} />}
      disabled={disabled || loading}
      aria-busy={loading}
      onClick={onClick}
    >
      {children}
    </Button>
  )
}

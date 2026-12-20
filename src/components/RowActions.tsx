import { Button, Dropdown, type MenuProps } from 'antd'
import { MoreOutlined } from '@ant-design/icons'

interface RowActionsProps {
  items: MenuProps['items']
  onAction: (key: string) => void
  label?: string
  disabled?: boolean
}

/** 表格行操作统一入口：单按钮 + 二级菜单，避免每行铺开多个描边/危险按钮 */
export default function RowActions({
  items,
  onAction,
  label = '更多操作',
  disabled = false,
}: RowActionsProps) {
  return (
    <Dropdown
      trigger={['click']}
      disabled={disabled}
      menu={{
        items,
        onClick: ({ key, domEvent }) => {
          domEvent.stopPropagation()
          onAction(key)
        },
      }}
    >
      <Button
        type="text"
        size="small"
        className="v2-row-more"
        icon={<MoreOutlined />}
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={(event) => event.stopPropagation()}
      />
    </Dropdown>
  )
}

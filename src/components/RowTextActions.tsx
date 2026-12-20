import { Fragment } from 'react'
import { Button, Flex } from 'antd'

export interface RowTextActionItem {
  key: string
  label: string
  danger?: boolean
  hidden?: boolean
}

interface RowTextActionsProps {
  items: RowTextActionItem[]
  onAction: (key: string) => void
}

/** 少量行操作的表格平铺文字按钮（如 编辑 | 删除、查看 | 关闭），避免每次点击展开下拉菜单 */
export default function RowTextActions({ items, onAction }: RowTextActionsProps) {
  const visibleItems = items.filter((item) => !item.hidden)
  return (
    <Flex align="center" justify="flex-end">
      {visibleItems.map((item, index) => (
        <Fragment key={item.key}>
          {index > 0 ? <span className="v2-action-sep" aria-hidden="true" /> : null}
          <Button
            type="link"
            size="small"
            danger={item.danger}
            style={{ padding: 0, height: 'auto', fontSize: 13 }}
            onClick={(event) => {
              event.stopPropagation()
              onAction(item.key)
            }}
          >
            {item.label}
          </Button>
        </Fragment>
      ))}
    </Flex>
  )
}

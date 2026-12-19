import type { ReactNode } from 'react'
import { Empty, Flex } from 'antd'

interface TableEmptyProps {
  description: ReactNode
  action?: ReactNode
}

/** 表格统一空状态：简洁插图 + 说明文字 + 可选操作按钮 */
export default function TableEmpty({ description, action }: TableEmptyProps) {
  return (
    <Flex vertical align="center" gap={12} style={{ padding: '16px 12px' }}>
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={<span style={{ color: 'var(--v2-text-secondary)' }}>{description}</span>}
        style={{ margin: 0 }}
      />
      {action ? <div>{action}</div> : null}
    </Flex>
  )
}

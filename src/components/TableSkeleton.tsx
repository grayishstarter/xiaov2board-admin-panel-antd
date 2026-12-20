import { Skeleton } from 'antd'

interface TableSkeletonProps {
  rows?: number
}

/** 列表首屏加载骨架：保留所在区块工具栏，避免先闪空状态 */
export default function TableSkeleton({ rows = 6 }: TableSkeletonProps) {
  return (
    <div className="v2-table-skeleton" aria-busy="true" aria-label="列表加载中">
      <Skeleton active paragraph={{ rows }} />
    </div>
  )
}

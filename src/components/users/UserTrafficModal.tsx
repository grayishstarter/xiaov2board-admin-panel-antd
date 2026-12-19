import { useCallback, useEffect, useRef, useState } from 'react'
import { Modal, Table, Typography, type TableColumnsType } from 'antd'
import { fetchUserStats } from '@/api/users'
import TableEmpty from '@/components/TableEmpty'
import { errorMessage } from '@/lib/http'
import { formatBytes, formatDate } from '@/lib/format'
import type { UserStatRecord } from '@/types/api'

interface UserTrafficModalProps {
  open: boolean
  user: { id: number; email?: string | null } | null
  onClose: () => void
}

export default function UserTrafficModal({ open, user, onClose }: UserTrafficModalProps) {
  const [records, setRecords] = useState<UserStatRecord[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const requestSeq = useRef(0)

  const load = useCallback(async (uid: number, current: number, size: number) => {
    const seq = ++requestSeq.current
    setLoading(true)
    setError('')
    try {
      const result = await fetchUserStats({ user_id: uid, current, pageSize: size })
      if (seq !== requestSeq.current) return
      setRecords(result.data)
      setTotal(result.total)
    } catch (err) {
      if (seq !== requestSeq.current) return
      setError(errorMessage(err) || '流量记录加载失败')
      setRecords([])
      setTotal(0)
    } finally {
      if (seq === requestSeq.current) setLoading(false)
    }
  }, [])

  const userId = user?.id ?? null

  useEffect(() => {
    if (!open || userId === null) return
    setPage(1)
    setPageSize(10)
    setRecords([])
    setTotal(0)
    void load(userId, 1, 10)
    return () => {
      requestSeq.current += 1
    }
  }, [open, userId, load])

  const columns: TableColumnsType<UserStatRecord> = [
    {
      title: '统计日期',
      dataIndex: 'record_at',
      render: (value: number) => formatDate(value, false),
    },
    { title: '上行', dataIndex: 'u', render: (value: number) => formatBytes(value) },
    { title: '下行', dataIndex: 'd', render: (value: number) => formatBytes(value) },
    { title: '倍率', dataIndex: 'server_rate', render: (value: string) => `×${value}` },
    {
      title: '类型',
      dataIndex: 'record_type',
      render: (value: string) => (value === 'm' ? '月统计' : '日统计'),
    },
  ]

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={760}
      destroyOnHidden
      title={`流量记录${user?.email ? ` · ${user.email}` : ''}`}
    >
      {error ? <div className="v2-alert v2-alert-danger">{error}</div> : null}
      <Table<UserStatRecord>
        rowKey="id"
        size="small"
        loading={loading}
        dataSource={records}
        columns={columns}
        locale={{ emptyText: <TableEmpty description="暂无流量记录" /> }}
        styles={{ pagination: { root: { padding: '0 16px' } } }}
        pagination={{
          current: page,
          pageSize,
          total,
          size: 'small',
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
          showTotal: (value) => `共 ${value} 条`,
          onChange: (nextPage, nextSize) => {
            if (!user) return
            const targetPage = nextSize !== pageSize ? 1 : nextPage
            setPage(targetPage)
            setPageSize(nextSize)
            void load(user.id, targetPage, nextSize)
          },
        }}
      />
      {user?.email ? (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          用户：{user.email}
        </Typography.Text>
      ) : null}
    </Modal>
  )
}

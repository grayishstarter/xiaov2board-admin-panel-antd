import { useCallback, useEffect, useRef, useState } from 'react'
import { Modal, Pagination, Skeleton, Table, Typography, type TableColumnsType } from 'antd'
import { fetchUserStats } from '@/api/users'
import MobileCardList from '@/components/MobileCardList'
import TableEmpty from '@/components/TableEmpty'
import { errorMessage } from '@/lib/http'
import { formatBytes, formatDate } from '@/lib/format'
import { useIsMobile } from '@/hooks/useIsMobile'
import type { UserStatRecord } from '@/types/api'

interface UserTrafficModalProps {
  open: boolean
  user: { id: number; email?: string | null } | null
  onClose: () => void
}

export default function UserTrafficModal({ open, user, onClose }: UserTrafficModalProps) {
  const isMobile = useIsMobile()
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
      {isMobile ? (
        <MobileCardList busy={loading && records.length > 0} tip="正在加载流量记录…" style={{ padding: 0 }}>
          {loading && !records.length ? (
            <Skeleton active paragraph={{ rows: 4 }} />
          ) : records.length ? (
            records.map((record) => (
              <div key={record.id} className="v2-mobile-card">
                <div className="v2-mobile-card-head">
                  <span className="v2-mobile-card-title">
                    {formatDate(record.record_at, false)}
                  </span>
                  <span className="v2-mobile-card-sub">
                    {record.record_type === 'm' ? '月统计' : '日统计'}
                  </span>
                </div>
                <div className="v2-mobile-card-grid">
                  <div>
                    <span>上行</span>
                    <strong>{formatBytes(record.u)}</strong>
                  </div>
                  <div>
                    <span>下行</span>
                    <strong>{formatBytes(record.d)}</strong>
                  </div>
                  <div>
                    <span>倍率</span>
                    <strong>×{record.server_rate}</strong>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <TableEmpty description="暂无流量记录" />
          )}
          <div className="v2-mobile-pagination">
            <Pagination
              size="small"
              current={page}
              pageSize={pageSize}
              total={total}
              showSizeChanger
              pageSizeOptions={[10, 20, 50]}
              showTotal={(value) => `共 ${value} 条`}
              onChange={(nextPage, nextSize) => {
                if (!user) return
                const targetPage = nextSize !== pageSize ? 1 : nextPage
                setPage(targetPage)
                setPageSize(nextSize)
                void load(user.id, targetPage, nextSize)
              }}
            />
          </div>
        </MobileCardList>
      ) : (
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
      )}
      {user?.email ? (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          用户：{user.email}
        </Typography.Text>
      ) : null}
    </Modal>
  )
}

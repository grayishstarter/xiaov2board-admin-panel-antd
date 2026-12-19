import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, Skeleton, Table, Typography } from 'antd'
import { CheckCircleFilled, CloseCircleFilled, ReloadOutlined } from '@ant-design/icons'
import { fetchQueueSystemStatus, fetchQueueStats, fetchQueueWorkload } from '@/api/queue'
import TableEmpty from '@/components/TableEmpty'
import { errorMessage } from '@/lib/http'
import type { QueueStats, QueueWorkloadItem, SystemStatus } from '@/types/api'

const QUEUE_NAMES: Record<string, string> = {
  order_handle: '订单队列',
  send_email: '邮件队列',
  send_email_mass: '邮件群发队列',
  send_telegram: 'Telegram 消息队列',
  stat: '统计队列',
  traffic_fetch: '流量消费队列',
}

export default function QueuePage() {
  const [stats, setStats] = useState<QueueStats | null>(null)
  const [workload, setWorkload] = useState<QueueWorkloadItem[]>([])
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const loadingRef = useRef(false)

  const load = useCallback(async () => {
    if (loadingRef.current) return
    loadingRef.current = true
    setLoading(true)
    setError('')
    try {
      const results = await Promise.allSettled([
        fetchQueueStats(),
        fetchQueueWorkload(),
        fetchQueueSystemStatus(),
      ])
      const [statsResult, workloadResult, statusResult] = results
      if (statsResult.status === 'fulfilled') setStats(statsResult.value)
      if (workloadResult.status === 'fulfilled') setWorkload(workloadResult.value ?? [])
      if (statusResult.status === 'fulfilled') setSystemStatus(statusResult.value)
      if (statsResult.status === 'rejected') {
        setError(errorMessage(statsResult.reason) || '队列数据加载失败')
      }
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => {
      if (document.hidden || loadingRef.current) return
      void load()
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [load])

  const queues = workload.filter((item) => item.name !== 'default')
  const running = Boolean(stats?.status)

  return (
    <div>
      {error ? <div className="v2-alert v2-alert-danger">{error}</div> : null}

      {loading && !stats ? (
        <div className="v2-block">
          <div className="v2-block-content">
            <Skeleton active paragraph={{ rows: 6 }} />
          </div>
        </div>
      ) : (
        <>
          <div className="v2-block">
            <div className="v2-block-header">
              <h3 className="v2-block-title">总览</h3>
              <Button size="small" icon={<ReloadOutlined spin={loading} />} onClick={() => void load()}>
                刷新
              </Button>
            </div>
            <div className="v2-block-content v2-block-content-p0">
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                }}
              >
                <div style={{ padding: 20, borderRight: '1px solid var(--v2-border)', borderBottom: '1px solid var(--v2-border)' }}>
                  <div>当前作业量</div>
                  <div style={{ marginTop: 20, fontSize: 24 }}>{stats?.jobsPerMinute ?? 0}</div>
                </div>
                <div style={{ padding: 20, borderRight: '1px solid var(--v2-border)', borderBottom: '1px solid var(--v2-border)' }}>
                  <div>近一小时处理量</div>
                  <div style={{ marginTop: 20, fontSize: 24 }}>{stats?.recentJobs ?? 0}</div>
                </div>
                <div style={{ padding: 20, borderRight: '1px solid var(--v2-border)', borderBottom: '1px solid var(--v2-border)' }}>
                  <div>7日内报错数量</div>
                  <div style={{ marginTop: 20, fontSize: 24 }}>{stats?.failedJobs ?? 0}</div>
                </div>
                <div style={{ padding: 20, borderBottom: '1px solid var(--v2-border)' }}>
                  <div>状态</div>
                  <div style={{ marginTop: 20, fontSize: 24 }}>
                    {running ? '运行中' : '未启动'}{' '}
                    {running ? (
                      <CheckCircleFilled style={{ color: '#52c41a', fontSize: 18 }} />
                    ) : (
                      <CloseCircleFilled style={{ color: '#ff4d4f', fontSize: 18 }} />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="v2-block">
            <div className="v2-block-header">
              <h3 className="v2-block-title">当前作业详情</h3>
            </div>
            <div className="v2-block-content v2-block-content-p0">
              <Table<QueueWorkloadItem>
                rowKey="name"
                pagination={false}
                dataSource={queues}
                locale={{ emptyText: <TableEmpty description="暂无业务队列数据" /> }}
                columns={[
                  {
                    title: '队列名称',
                    dataIndex: 'name',
                    render: (name: string, queue) => (
                      <div>
                        <Typography.Text strong>{QUEUE_NAMES[name] || name}</Typography.Text>
                        {queue.split_queues?.length ? (
                          <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                            {queue.split_queues
                              .map((item) => `${item.name}: ${item.length}`)
                              .join(' · ')}
                          </Typography.Text>
                        ) : null}
                      </div>
                    ),
                  },
                  {
                    title: '作业量（进程）',
                    dataIndex: 'processes',
                    width: 180,
                  },
                  {
                    title: '任务量（待处理）',
                    dataIndex: 'length',
                    width: 180,
                  },
                  {
                    title: '占用时间',
                    dataIndex: 'wait',
                    width: 160,
                    align: 'right',
                    render: (value: number | string) => `${value}s`,
                  },
                ]}
              />
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '4px 24px',
                  padding: '12px 20px',
                  color: 'var(--v2-text-tertiary)',
                  fontSize: 12,
                  borderTop: '1px solid var(--v2-border)',
                }}
              >
                <span>Horizon 进程：{stats?.processes ?? 0}</span>
                <span>暂停的主进程：{stats?.pausedMasters ?? 0}</span>
                <span>调度器：{systemStatus?.schedule ? '正常' : '未运行'}</span>
                <span>
                  调度器最后执行：
                  {systemStatus?.schedule_last_runtime
                    ? new Date(Number(systemStatus.schedule_last_runtime) * 1000).toLocaleString('zh-CN')
                    : '—'}
                </span>
                <span>每 30 秒自动刷新</span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

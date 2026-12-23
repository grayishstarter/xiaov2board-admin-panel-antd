import { useCallback, useState } from 'react'
import { Skeleton, Table, Typography } from 'antd'
import { CheckCircleFilled, CloseCircleFilled } from '@ant-design/icons'
import { fetchQueueSystemStatus, fetchQueueStats, fetchQueueWorkload } from '@/api/queue'
import MobileCardList from '@/components/MobileCardList'
import PanelBusy from '@/components/PanelBusy'
import RefreshButton from '@/components/RefreshButton'
import TableEmpty from '@/components/TableEmpty'
import { usePolling, type PollingTrigger } from '@/hooks/usePolling'
import { useIsMobile } from '@/hooks/useIsMobile'
import { errorMessage } from '@/lib/http'
import { formatClock, formatDate } from '@/lib/format'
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
  const isMobile = useIsMobile()
  const [stats, setStats] = useState<QueueStats | null>(null)
  const [workload, setWorkload] = useState<QueueWorkloadItem[]>([])
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async (trigger: PollingTrigger) => {
    const showBusy = trigger === 'initial' || trigger === 'manual'
    if (showBusy) setLoading(true)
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
        const message = errorMessage(statsResult.reason) || '队列数据加载失败'
        setError(message)
        throw new Error(message)
      }
      setError('')
    } finally {
      if (showBusy) setLoading(false)
    }
  }, [])

  const { lastUpdatedAt, failing, refresh } = usePolling(load, 30_000, {
    enabled: true,
    immediate: true,
  })

  const queues = workload.filter((item) => item.name !== 'default')
  const running = Boolean(stats?.status)
  const panelBusy = loading && Boolean(stats)

  return (
    <div>
      {error ? <div className="v2-alert v2-alert-danger">{error}</div> : null}
      {failing ? (
        <div className="v2-alert v2-alert-warning" role="status">
          自动刷新失败，将在稍后自动重试；也可点击右上角刷新。
        </div>
      ) : null}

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
              <RefreshButton size="small" loading={loading} onClick={refresh} />
            </div>
            <PanelBusy
              busy={panelBusy}
              tip="正在刷新队列数据…"
              className="v2-block-content v2-block-content-p0"
            >
              <div className="v2-queue-grid">
                <div className="v2-queue-cell">
                  <div className="v2-queue-label">当前作业量</div>
                  <div className="v2-queue-value">{stats?.jobsPerMinute ?? 0}</div>
                </div>
                <div className="v2-queue-cell">
                  <div className="v2-queue-label">近一小时处理量</div>
                  <div className="v2-queue-value">{stats?.recentJobs ?? 0}</div>
                </div>
                <div className="v2-queue-cell">
                  <div className="v2-queue-label">7 日内报错数量</div>
                  <div className="v2-queue-value">{stats?.failedJobs ?? 0}</div>
                </div>
                <div className="v2-queue-cell">
                  <div className="v2-queue-label">状态</div>
                  <div className="v2-queue-value">
                    {running ? '运行中' : '未启动'}
                    {running ? (
                      <CheckCircleFilled className="v2-queue-value-icon is-ok" />
                    ) : (
                      <CloseCircleFilled className="v2-queue-value-icon is-bad" />
                    )}
                  </div>
                </div>
              </div>
            </PanelBusy>
          </div>

          <div className="v2-block">
            <div className="v2-block-header">
              <h3 className="v2-block-title">当前作业详情</h3>
            </div>
            {isMobile ? (
              <MobileCardList busy={panelBusy}>
                {queues.length ? (
                  queues.map((queue) => (
                    <div key={queue.name} className="v2-mobile-card">
                      <div className="v2-mobile-card-head">
                        <span className="v2-mobile-card-title">
                          {QUEUE_NAMES[queue.name] || queue.name}
                        </span>
                      </div>
                      {queue.split_queues?.length ? (
                        <div className="v2-mobile-card-meta">
                          {queue.split_queues.map((item) => (
                            <span key={item.name}>
                              {item.name}: {item.length}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      <div className="v2-mobile-card-grid">
                        <div>
                          <span>作业量（进程）</span>
                          <strong>{queue.processes}</strong>
                        </div>
                        <div>
                          <span>任务量（待处理）</span>
                          <strong>{queue.length}</strong>
                        </div>
                        <div>
                          <span>占用时间</span>
                          <strong>{queue.wait}s</strong>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <TableEmpty description="暂无业务队列数据" />
                )}
              </MobileCardList>
            ) : (
              <div className="v2-block-content v2-block-content-p0">
                <Table<QueueWorkloadItem>
                  rowKey="name"
                  pagination={false}
                  dataSource={queues}
                  loading={panelBusy}
                  scroll={{ x: 560 }}
                  locale={{ emptyText: <TableEmpty description="暂无业务队列数据" /> }}
                  columns={[
                    {
                      title: '队列名称',
                      dataIndex: 'name',
                      render: (name: string, queue) => (
                        <div>
                          <Typography.Text strong>{QUEUE_NAMES[name] || name}</Typography.Text>
                          {queue.split_queues?.length ? (
                            <span className="v2-cell-sub">
                              {queue.split_queues
                                .map((item) => `${item.name}: ${item.length}`)
                                .join(' · ')}
                            </span>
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
                      render: (value: number | string) => `${value}s`,
                    },
                  ]}
                />
              </div>
            )}
            <div className="v2-queue-meta">
                <span>Horizon 进程 {stats?.processes ?? 0}</span>
                <span>暂停的主进程 {stats?.pausedMasters ?? 0}</span>
                <span>调度器 {systemStatus?.schedule ? '正常' : '未运行'}</span>
                <span>
                  最后执行{' '}
                  {systemStatus?.schedule_last_runtime
                    ? formatDate(Number(systemStatus.schedule_last_runtime))
                    : '—'}
                </span>
                <span>每 30 秒自动刷新</span>
                <span>上次更新 {formatClock(lastUpdatedAt)}</span>
                {failing ? (
                  <span className="v2-text-danger">自动刷新失败，稍后重试</span>
                ) : null}
              </div>
          </div>
        </>
      )}
    </div>
  )
}

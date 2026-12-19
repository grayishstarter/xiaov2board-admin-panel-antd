import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Flex,
  Progress,
  Row,
  Segmented,
  Skeleton,
  Space,
  Tag,
  theme,
  Typography,
} from 'antd'
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  BarChartOutlined,
  DollarOutlined,
  EyeOutlined,
  FileTextOutlined,
  FundOutlined,
  ReloadOutlined,
  TeamOutlined,
  UserAddOutlined,
  WalletOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import '@/lib/charts'
import ReactEChartsCore from 'echarts-for-react/lib/core'
import * as echarts from 'echarts/core'
import type { EChartsOption } from 'echarts'
import { useThemeMode } from '@/theme/ThemeContext'
import { getPalette } from '@/theme/palette'
import {
  fetchOverview,
  fetchQueueMonitorStatus,
  fetchServerLastRank,
  fetchServerTodayRank,
  fetchSiteConfig,
  fetchTrend,
  fetchUserLastRank,
  fetchUserTodayRank,
} from '@/api/dashboard'
import { protocolLabel } from '@/lib/constants'
import { formatCompactMoney, formatCompactNumber, formatPercent } from '@/lib/format'
import type {
  DashboardOverview,
  ServerRank,
  StatPoint,
  UserRank,
} from '@/types/api'

interface TrendPoint {
  date: string
  revenue: number
  commission: number
  registrations: number
  orders: number
  commissionCount: number
}

interface StatCardData {
  key: string
  label: string
  value: string
  delta: number | null
  hint: string
  icon: React.ReactNode
}

type Metric = 'revenue' | 'orders' | 'registrations' | 'commission' | 'commissionCount'

function percentChange(current: number, previous: number): number | null {
  if (!previous) return current > 0 ? 100 : null
  return ((current - previous) / previous) * 100
}

function DeltaBadge({ delta }: { delta: number | null }) {
  if (delta === null) return null
  const positive = delta > 0
  const negative = delta < 0
  return (
    <Tag
      color={positive ? 'success' : negative ? 'error' : 'default'}
      style={{ marginInlineEnd: 0, borderRadius: 999, fontSize: 11 }}
      icon={positive ? <ArrowUpOutlined /> : negative ? <ArrowDownOutlined /> : undefined}
    >
      {formatPercent(delta)}
    </Tag>
  )
}

function StatCard({ stat }: { stat: StatCardData }) {
  const { token } = theme.useToken()
  return (
    <Card styles={{ body: { padding: 16 } }}>
      <Flex align="flex-start" justify="space-between" gap={8}>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {stat.label}
        </Typography.Text>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            display: 'grid',
            placeItems: 'center',
            background: token.colorFillTertiary,
            color: token.colorTextSecondary,
            flexShrink: 0,
          }}
        >
          {stat.icon}
        </div>
      </Flex>
      <div style={{ fontSize: 26, fontWeight: 600, marginTop: 6, lineHeight: 1.25 }}>
        {stat.value}
      </div>
      <Flex align="center" gap={6} wrap style={{ marginTop: 8, fontSize: 12 }}>
        <DeltaBadge delta={stat.delta} />
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {stat.hint}
        </Typography.Text>
      </Flex>
    </Card>
  )
}

interface RankItem {
  id: string | number
  name: string
  value: number
  meta?: string
}

function RankList({
  title,
  description,
  items,
  loading,
}: {
  title: string
  description: string
  items: RankItem[]
  loading: boolean
}) {
  const { token } = theme.useToken()
  const top = items.slice(0, 15)
  const max = Math.max(...top.map((item) => Number(item.value) || 0), 1)

  return (
    <Card
      title={title}
      extra={
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {description}
        </Typography.Text>
      }
    >
      {loading ? (
        <Space orientation="vertical" style={{ width: '100%' }} size={16}>
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} active paragraph={{ rows: 1 }} title={false} />
          ))}
        </Space>
      ) : top.length === 0 ? (
        <Empty description="暂无排行数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      ) : (
        <div style={{ maxHeight: 360, overflowY: 'auto', paddingInlineEnd: 4 }}>
          <Space orientation="vertical" style={{ width: '100%' }} size={14}>
            {top.map((item, index) => (
              <div key={item.id}>
                <Flex align="center" gap={10}>
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 6,
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 12,
                      fontWeight: 600,
                      flexShrink: 0,
                      background: index === 0 ? token.colorPrimaryBg : token.colorFillTertiary,
                      color: index === 0 ? token.colorPrimary : token.colorTextSecondary,
                    }}
                  >
                    {index + 1}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Flex justify="space-between" gap={8} align="baseline">
                      <Typography.Text ellipsis style={{ fontSize: 13 }}>
                        {item.name}
                      </Typography.Text>
                      <Typography.Text type="secondary" style={{ fontSize: 12, flexShrink: 0 }}>
                        {Number(item.value).toFixed(1)} GB
                      </Typography.Text>
                    </Flex>
                    <Flex align="center" gap={8} style={{ marginTop: 4 }}>
                      <Progress
                        percent={Math.max((item.value / max) * 100, 3)}
                        showInfo={false}
                        size="small"
                        style={{ flex: 1, margin: 0 }}
                      />
                      {item.meta ? (
                        <Typography.Text
                          type="secondary"
                          ellipsis
                          style={{ fontSize: 11, maxWidth: '40%' }}
                        >
                          {item.meta}
                        </Typography.Text>
                      ) : null}
                    </Flex>
                  </div>
                </Flex>
              </div>
            ))}
          </Space>
        </div>
      )}
    </Card>
  )
}

function DashboardSkeleton() {
  return (
    <>
      <Row gutter={[12, 12]}>
        {Array.from({ length: 5 }).map((_, index) => (
          <Col key={index} flex="1 1 180px" style={{ minWidth: 0 }}>
            <Card>
              <Skeleton active title={false} paragraph={{ rows: 2 }} />
            </Card>
          </Col>
        ))}
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }} align="stretch">
        <Col xs={24} xl={16}>
          <Card title="趋势概览" style={{ height: '100%' }}>
            <Skeleton active paragraph={{ rows: 7 }} />
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card title="运营待办" style={{ height: '100%' }}>
            <Space orientation="vertical" style={{ width: '100%' }} size={12}>
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} active title={false} paragraph={{ rows: 1 }} />
              ))}
            </Space>
          </Card>
        </Col>
      </Row>

      <Card style={{ marginTop: 16, overflow: 'hidden' }} styles={{ body: { padding: 0 } }}>
        <Row>
          {Array.from({ length: 4 }).map((_, index) => (
            <Col key={index} xs={12} md={6}>
              <div style={{ height: '100%', padding: 16 }}>
                <Skeleton active title={false} paragraph={{ rows: 2 }} />
              </div>
            </Col>
          ))}
        </Row>
      </Card>

      <Flex align="center" justify="space-between" style={{ marginTop: 24, marginBottom: 12 }}>
        <Skeleton active title={{ width: 140 }} paragraph={{ rows: 1 }} style={{ width: 260 }} />
        <Skeleton.Input active size="small" style={{ width: 96, height: 24 }} />
      </Flex>

      <Row gutter={[16, 16]}>
        {Array.from({ length: 2 }).map((_, index) => (
          <Col key={index} xs={24} lg={12}>
            <Card>
              <Skeleton active title={{ width: '42%' }} paragraph={{ rows: 6 }} />
            </Card>
          </Col>
        ))}
      </Row>
    </>
  )
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const { mode } = useThemeMode()
  const { token } = theme.useToken()

  const [overview, setOverview] = useState<DashboardOverview | null>(null)
  const [trend, setTrend] = useState<StatPoint[]>([])
  const [serverRank, setServerRank] = useState<ServerRank[]>([])
  const [serverLastRank, setServerLastRank] = useState<ServerRank[]>([])
  const [userRank, setUserRank] = useState<UserRank[]>([])
  const [userLastRank, setUserLastRank] = useState<UserRank[]>([])
  const [currencySymbol, setCurrencySymbol] = useState('¥')
  const [queueStatus, setQueueStatus] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [rankScope, setRankScope] = useState<'today' | 'yesterday'>('today')
  const [metric, setMetric] = useState<Metric>('revenue')

  const fetchAll = useCallback(async () => {
    setLoading(true)
    setError('')
    const results = await Promise.allSettled([
      fetchOverview(),
      fetchTrend(),
      fetchServerTodayRank(),
      fetchServerLastRank(),
      fetchUserTodayRank(),
      fetchUserLastRank(),
      fetchSiteConfig(),
      fetchQueueMonitorStatus(),
    ])

    const [
      overviewResult,
      trendResult,
      serverResult,
      serverLastResult,
      userResult,
      userLastResult,
      siteResult,
      queueMonitorResult,
    ] = results

    if (overviewResult.status === 'fulfilled') setOverview(overviewResult.value)
    if (trendResult.status === 'fulfilled') setTrend(trendResult.value ?? [])
    if (serverResult.status === 'fulfilled') setServerRank(serverResult.value ?? [])
    if (serverLastResult.status === 'fulfilled') setServerLastRank(serverLastResult.value ?? [])
    if (userResult.status === 'fulfilled') setUserRank(userResult.value ?? [])
    if (userLastResult.status === 'fulfilled') setUserLastRank(userLastResult.value ?? [])
    if (siteResult.status === 'fulfilled') {
      const symbol = siteResult.value?.site?.currency_symbol
      if (typeof symbol === 'string' && symbol.trim()) setCurrencySymbol(symbol.trim())
    }
    setQueueStatus(
      queueMonitorResult.status === 'fulfilled' ? queueMonitorResult.value : null,
    )

    if (overviewResult.status === 'rejected') {
      const reason = overviewResult.reason as Error
      setError(reason?.message || '概览数据加载失败')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void fetchAll()
  }, [fetchAll])

  const trendSeries = useMemo<TrendPoint[]>(() => {
    const map = new Map<string, TrendPoint>()
    for (const point of trend) {
      const item =
        map.get(point.date) ??
        {
          date: point.date,
          revenue: 0,
          commission: 0,
          registrations: 0,
          orders: 0,
          commissionCount: 0,
        }
      switch (point.type) {
        case '收款金额':
          item.revenue = Number(point.value) || 0
          break
        case '佣金金额(已发放)':
          item.commission = Number(point.value) || 0
          break
        case '注册人数':
          item.registrations = Number(point.value) || 0
          break
        case '收款笔数':
          item.orders = Number(point.value) || 0
          break
        case '佣金笔数(已发放)':
          item.commissionCount = Number(point.value) || 0
          break
      }
      map.set(point.date, item)
    }
    return [...map.values()]
  }, [trend])

  const chartData = useMemo(
    () => ({
      dates: trendSeries.map((item) => item.date),
      revenue: trendSeries.map((item) => Number(item.revenue.toFixed(2))),
      commission: trendSeries.map((item) => Number(item.commission.toFixed(2))),
      registrations: trendSeries.map((item) => item.registrations),
      orders: trendSeries.map((item) => item.orders),
      commissionCount: trendSeries.map((item) => item.commissionCount),
    }),
    [trendSeries],
  )

  const yesterdayPoint = useMemo(() => {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    const label = `${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(
      yesterday.getDate(),
    ).padStart(2, '0')}`
    return trendSeries.find((item) => item.date === label) ?? null
  }, [trendSeries])

  const hasYesterday = Boolean(yesterdayPoint)
  const dayIncome = Number(overview?.day_income || 0) / 100
  const dayRegisterTotal = Number(overview?.day_register_total || 0)
  const monthRegisterTotal = Number(overview?.month_register_total || 0)
  const monthIncome = Number(overview?.month_income || 0) / 100
  const lastMonthIncome = Number(overview?.last_month_income || 0) / 100
  const commissionMonthPayout = Number(overview?.commission_month_payout || 0) / 100
  const commissionLastMonthPayout = Number(overview?.commission_last_month_payout || 0) / 100

  const money = (value: number) =>
    `${currencySymbol}${value.toLocaleString('zh-CN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`

  const stats: StatCardData[] = useMemo(
    () => [
      {
        key: 'dayIncome',
        label: '今日收益',
        value: money(dayIncome),
        delta: hasYesterday ? percentChange(dayIncome, yesterdayPoint?.revenue ?? 0) : null,
        hint: hasYesterday ? '较上日' : '暂无上日统计',
        icon: <DollarOutlined />,
      },
      {
        key: 'online',
        label: '在线用户',
        value: (overview?.online_user ?? 0).toLocaleString('zh-CN'),
        delta: null,
        hint: '最近 10 分钟有流量上报',
        icon: <EyeOutlined />,
      },
      {
        key: 'register',
        label: '今日注册',
        value: dayRegisterTotal.toLocaleString('zh-CN'),
        delta: hasYesterday ? percentChange(dayRegisterTotal, yesterdayPoint?.registrations ?? 0) : null,
        hint: hasYesterday ? '较上日' : '暂无上日统计',
        icon: <UserAddOutlined />,
      },
      {
        key: 'tickets',
        label: '待处理工单',
        value: (overview?.ticket_pending_total ?? 0).toLocaleString('zh-CN'),
        delta: null,
        hint: '需要尽快回复',
        icon: <FileTextOutlined />,
      },
      {
        key: 'commission',
        label: '待确认佣金',
        value: (overview?.commission_pending_total ?? 0).toLocaleString('zh-CN'),
        delta: null,
        hint: '订单笔数',
        icon: <WalletOutlined />,
      },
      {
        key: 'monthIncome',
        label: '本月收益',
        value: money(monthIncome),
        delta: percentChange(monthIncome, lastMonthIncome),
        hint: `上月 ${money(lastMonthIncome)}`,
        icon: <FundOutlined />,
      },
      {
        key: 'lastMonthIncome',
        label: '上月收益',
        value: money(lastMonthIncome),
        delta: null,
        hint: `本月 ${money(monthIncome)}`,
        icon: <FundOutlined />,
      },
      {
        key: 'lastPayout',
        label: '上月佣金支出',
        value: money(commissionLastMonthPayout),
        delta: null,
        hint: `本月 ${money(commissionMonthPayout)}`,
        icon: <DollarOutlined />,
      },
      {
        key: 'monthRegister',
        label: '本月新增用户',
        value: monthRegisterTotal.toLocaleString('zh-CN'),
        delta: null,
        hint: `今日新增 ${dayRegisterTotal} 人`,
        icon: <TeamOutlined />,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [overview, hasYesterday, yesterdayPoint, monthRegisterTotal, dayRegisterTotal, currencySymbol],
  )

  // 对齐原版：仅当监控接口返回非空且不为 running 时判定队列服务异常
  const queueIssue = Boolean(queueStatus && queueStatus !== 'running')

  const metrics: Array<{ value: Metric; label: string }> = [
    { value: 'revenue', label: '收益' },
    { value: 'orders', label: '收款笔数' },
    { value: 'registrations', label: '注册' },
    { value: 'commission', label: '佣金金额' },
    { value: 'commissionCount', label: '佣金笔数' },
  ]

  const seriesData =
    metric === 'revenue'
      ? chartData.revenue
      : metric === 'registrations'
        ? chartData.registrations
        : metric === 'commission'
          ? chartData.commission
          : metric === 'commissionCount'
            ? chartData.commissionCount
            : chartData.orders

  const isMoney = metric === 'revenue' || metric === 'commission'
  const isBar = metric === 'orders' || metric === 'commissionCount'
  const total = seriesData.reduce((sum, value) => sum + Number(value || 0), 0)
  const totalLabel = isMoney
    ? money(total)
    : `${total.toLocaleString('zh-CN')}${metric === 'registrations' ? ' 人' : ' 笔'}`

  const palette = getPalette(mode)
  const chartToneMap: Record<Metric, string> = mode === 'dark'
    ? {
        revenue: palette.primary,
        orders: '#2dd4bf',
        registrations: '#a78bfa',
        commission: '#fbbf24',
        commissionCount: '#94a3b8',
      }
    : {
        revenue: palette.primary,
        orders: '#0e9384',
        registrations: '#7a5af8',
        commission: '#b54708',
        commissionCount: '#667085',
      }

  const chartOption: EChartsOption = useMemo(() => {
    const chartTone = chartToneMap[metric]
    const axisColor = palette.textSecondary
    const gridColor = mode === 'dark' ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.07)'
    const tooltipBg = palette.bgElevated
    const tooltipBorder = palette.borderStrong
    const tooltipText = palette.text

    return {
      aria: { enabled: true },
      animationDuration: 480,
      animationEasing: 'cubicOut',
      grid: { left: 8, right: 8, top: 12, bottom: 0, containLabel: true },
      tooltip: {
        trigger: 'axis',
        backgroundColor: tooltipBg,
        borderColor: tooltipBorder,
        borderWidth: 1,
        padding: [8, 12],
        textStyle: { color: tooltipText, fontSize: 12 },
        axisPointer: {
          type: 'line',
          lineStyle: { color: palette.primary, opacity: 0.45, type: 'dashed' },
        },
        formatter: (params: unknown) => {
          const item = (Array.isArray(params) ? params[0] : params) as {
            axisValue?: string
            value?: number
          }
          if (!item) return ''
          const value = Number(item.value || 0)
          const display = isMoney
            ? money(value)
            : `${value.toLocaleString('zh-CN')}${metric === 'registrations' ? ' 人' : ' 笔'}`
          return `<div style="font-weight:600;margin-bottom:2px">${item.axisValue ?? ''}</div><div style="opacity:.68">${display}</div>`
        },
      },
      xAxis: {
        type: 'category',
        data: chartData.dates,
        boundaryGap: isBar,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: axisColor, fontSize: 11, hideOverlap: true, margin: 10 },
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: gridColor, type: 'dashed' } },
        axisLabel: {
          color: axisColor,
          fontSize: 11,
          formatter: (value: number) =>
            isMoney ? formatCompactMoney(value, currencySymbol) : formatCompactNumber(value),
        },
      },
      series: [
        {
          type: isBar ? 'bar' : 'line',
          data: seriesData,
          smooth: isBar ? false : 0.15,
          showSymbol: false,
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: { width: 2, color: chartTone },
          itemStyle: {
            color: chartTone,
            borderRadius: isBar ? [4, 4, 0, 0] : 0,
          },
          barMaxWidth: 16,
          areaStyle: isBar
            ? undefined
            : {
                color: {
                  type: 'linear',
                  x: 0,
                  y: 0,
                  x2: 0,
                  y2: 1,
                  colorStops: [
                    { offset: 0, color: `${chartTone}1f` },
                    { offset: 1, color: `${chartTone}00` },
                  ],
                },
              },
        },
      ],
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metric, mode, chartData, isMoney, isBar, seriesData, currencySymbol])

  const serverItems: RankItem[] = (rankScope === 'today' ? serverRank : serverLastRank).map(
    (item) => ({
      id: item.server_id,
      name: item.server_name || `${protocolLabel(item.server_type)} #${item.server_id}`,
      value: Number(item.total) || 0,
      meta: protocolLabel(item.server_type),
    }),
  )

  const userItems: RankItem[] = (rankScope === 'today' ? userRank : userLastRank).map((item) => ({
    id: item.user_id,
    name: item.email || `用户 #${item.user_id}`,
    value: Number(item.total) || 0,
    meta: `ID ${item.user_id}`,
  }))

  const initialLoading = loading && !overview
  const primaryStats = stats.filter((stat) =>
    ['dayIncome', 'online', 'register', 'tickets', 'commission'].includes(stat.key),
  )
  const secondaryStats = stats.filter((stat) =>
    ['monthIncome', 'lastMonthIncome', 'lastPayout', 'monthRegister'].includes(stat.key),
  )

  const todoRows = [
    {
      key: 'queue',
      label: '队列服务',
      detail: queueIssue ? '运行异常，可能影响订单与邮件' : '运行正常',
      value: queueIssue ? '异常' : '正常',
      color: queueIssue ? 'error' : 'success',
      to: '/queue',
    },
    ...(overview?.ticket_pending_total
      ? [
          {
            key: 'tickets',
            label: '待处理工单',
            detail: '需要尽快回复用户',
            value: `${overview.ticket_pending_total} 条`,
            color: 'warning',
            to: '/tickets',
          },
        ]
      : []),
    ...(overview?.commission_pending_total
      ? [
          {
            key: 'commission',
            label: '待确认佣金',
            detail: '确认后才会进入发放流程',
            value: `${overview.commission_pending_total} 笔`,
            color: 'processing',
            to: '/orders?commissionPending=1',
          },
        ]
      : []),
  ]

  return (
    <div aria-busy={loading}>
      {error ? <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} /> : null}

      {initialLoading ? (
        <DashboardSkeleton />
      ) : overview ? (
        <>
          <Row gutter={[12, 12]}>
            {primaryStats.map((stat) => (
              <Col key={stat.key} flex="1 1 180px" style={{ minWidth: 0 }}>
                <StatCard stat={stat} />
              </Col>
            ))}
          </Row>

          <Row gutter={[16, 16]} style={{ marginTop: 16 }} align="stretch">
            <Col xs={24} xl={16}>
              <Card title="趋势概览" style={{ height: '100%' }}>
                <Flex align="center" justify="space-between" wrap gap={8}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    最近 {chartData.dates.length} 个统计日，合计 {totalLabel}
                  </Typography.Text>
                  <div style={{ maxWidth: '100%', overflowX: 'auto', paddingBottom: 2 }}>
                    <Segmented
                      value={metric}
                      options={metrics}
                      onChange={(value) => setMetric(value as Metric)}
                    />
                  </div>
                </Flex>
                <ReactEChartsCore
                  echarts={echarts}
                  option={chartOption}
                  style={{ height: 300, width: '100%' }}
                  notMerge
                  lazyUpdate
                />
              </Card>
            </Col>
            <Col xs={24} xl={8}>
              <Card
                title="运营待办"
                extra={
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    点击直达对应页面
                  </Typography.Text>
                }
                style={{ height: '100%' }}
              >
                <Space orientation="vertical" style={{ width: '100%' }} size={10}>
                  {todoRows.map((row) => (
                    <Card
                      key={row.key}
                      size="small"
                      hoverable
                      onClick={() => navigate(row.to)}
                      styles={{ body: { padding: 12 } }}
                    >
                      <Flex align="center" gap={10}>
                        <Tag color={row.color} style={{ marginInlineEnd: 0 }}>
                          {row.value}
                        </Tag>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <Typography.Text strong style={{ fontSize: 13, display: 'block' }}>
                            {row.label}
                          </Typography.Text>
                          <Typography.Text type="secondary" ellipsis style={{ fontSize: 12 }}>
                            {row.detail}
                          </Typography.Text>
                        </div>
                        {row.key === 'queue' && queueIssue ? (
                          <WarningOutlined style={{ color: token.colorError }} />
                        ) : (
                          <BarChartOutlined style={{ color: token.colorTextTertiary }} />
                        )}
                      </Flex>
                    </Card>
                  ))}
                  {todoRows.length === 1 && !queueIssue ? (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description="当前没有待处理事项"
                      style={{ marginBlock: 24 }}
                    />
                  ) : null}
                </Space>
              </Card>
            </Col>
          </Row>

          <Card style={{ marginTop: 16, overflow: 'hidden' }} styles={{ body: { padding: 0 } }}>
            <Row>
              {secondaryStats.map((stat, index) => (
                <Col key={stat.key} xs={12} sm={12} md={6}>
                  <div
                    style={{
                      height: '100%',
                      padding: 16,
                      borderInlineEnd:
                        index < secondaryStats.length - 1
                          ? `1px solid ${token.colorBorderSecondary}`
                          : undefined,
                      borderBottom: `1px solid ${token.colorBorderSecondary}`,
                    }}
                  >
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {stat.label}
                    </Typography.Text>
                    <div style={{ fontSize: 20, fontWeight: 600, marginTop: 4 }}>{stat.value}</div>
                    <Flex align="center" gap={6} wrap style={{ marginTop: 6, fontSize: 12 }}>
                      <DeltaBadge delta={stat.delta} />
                      <Typography.Text type="secondary" style={{ fontSize: 11 }} ellipsis>
                        {stat.hint}
                      </Typography.Text>
                    </Flex>
                  </div>
                </Col>
              ))}
            </Row>
          </Card>

          <Flex
            align="center"
            justify="space-between"
            gap={12}
            wrap
            style={{ marginTop: 24, marginBottom: 12 }}
          >
            <div>
              <Typography.Title level={5} style={{ margin: 0 }}>
                流量排行
              </Typography.Title>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                按总流量排序，各取前 15 名。
              </Typography.Text>
            </div>
            <Segmented
              value={rankScope}
              options={[
                { value: 'today', label: '今日' },
                { value: 'yesterday', label: '昨日' },
              ]}
              onChange={(value) => setRankScope(value as 'today' | 'yesterday')}
            />
          </Flex>

          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <RankList
                title={`${rankScope === 'today' ? '今日' : '昨日'}节点流量`}
                description="按节点总流量排序"
                items={serverItems}
                loading={loading}
              />
            </Col>
            <Col xs={24} lg={12}>
              <RankList
                title={`${rankScope === 'today' ? '今日' : '昨日'}用户流量`}
                description="按用户总流量排序"
                items={userItems}
                loading={loading}
              />
            </Col>
          </Row>
        </>
      ) : (
        <Empty description="暂无概览数据，请检查后台路径配置、管理员权限或稍后重试。">
          <Button icon={<ReloadOutlined />} onClick={() => void fetchAll()}>
            重新加载
          </Button>
        </Empty>
      )}
    </div>
  )
}

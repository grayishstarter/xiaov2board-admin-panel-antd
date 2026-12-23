import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import {
  App as AntdApp,
  Button,
  Col,
  Descriptions,
  Divider,
  Dropdown,
  Form,
  Input,
  InputNumber,
  Modal,
  Pagination,
  Row,
  Select,
  Skeleton,
  Table,
  Tooltip,
  Typography,
  type MenuProps,
  type TableColumnsType,
} from 'antd'
import {
  DownOutlined,
  LoadingOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import {
  assignOrder,
  cancelOrder,
  fetchOrderDetail,
  fetchOrders,
  markOrderPaid,
  updateOrderCommission,
} from '@/api/orders'
import { fetchUserDetail } from '@/api/users'
import { fetchPlans } from '@/api/plans'
import MobileCardList from '@/components/MobileCardList'
import FilterDrawer, { type FilterKey } from '@/components/FilterDrawer'
import RefreshButton from '@/components/RefreshButton'
import StatusTag, { type StatusTone } from '@/components/StatusTag'
import TableEmpty from '@/components/TableEmpty'
import TableSkeleton from '@/components/TableSkeleton'
import { errorMessage } from '@/lib/http'
import {
  ORDER_TYPE,
  PERIOD_LABELS,
  PERIOD_OPTIONS,
  commissionStatus,
  hasOrderCommission,
  orderStatus,
} from '@/lib/constants'
import { formatDate, formatMoney } from '@/lib/format'
import { usePendingIds } from '@/hooks/usePendingIds'
import type { FilterRule, Order, Plan } from '@/types/api'
import TableSettings from '@/components/TableSettings'
import { useTablePrefs, type TableColumnOption } from '@/hooks/useTablePrefs'
import { useIsMobile } from '@/hooks/useIsMobile'


function orderTone(status: number): StatusTone {
  if (status === 0) return 'warning'
  if (status === 1) return 'info'
  if (status === 3) return 'success'
  return 'neutral'
}

function commissionTone(status: number): StatusTone {
  if (status === 0) return 'warning'
  if (status === 1) return 'info'
  if (status === 2) return 'success'
  return 'neutral'
}

function isDepositOrder(order: Order) {
  return Number(order.type) === 9 || order.period === 'deposit'
}

function orderPlanText(order: Order, planMap: Map<number, string>) {
  if (isDepositOrder(order)) return '余额充值'
  return order.plan_name || (order.plan_id ? planMap.get(Number(order.plan_id)) || `#${order.plan_id}` : '—')
}

function orderPeriodText(order: Order) {
  if (isDepositOrder(order)) return '—'
  return PERIOD_LABELS[order.period] || order.period || '—'
}

function formatOrderDetailTime(value: number | null | undefined) {
  return value ? dayjs.unix(value).format('YYYY-MM-DD HH:mm:ss') : '—'
}

function normalizeCommissionFilters(filters: FilterRule[]): FilterRule[] {
  if (!filters.some((item) => item.key === 'commission_status')) return filters
  const next = [...filters]
  const has = (key: string, condition?: string) =>
    next.some((item) => item.key === key && (!condition || item.condition === condition))
  if (!has('commission_balance')) {
    next.push({ key: 'commission_balance', condition: '>', value: 0 })
  }
  if (!has('status')) {
    next.push({ key: 'status', condition: '!=', value: 0 })
    next.push({ key: 'status', condition: '!=', value: 2 })
  }
  if (!has('invite_user_id')) {
    next.push({ key: 'invite_user_id', condition: '!=', value: 0 })
  }
  return next
}

function parseOrdersFilters(params: URLSearchParams): FilterRule[] {
  const raw = params.get('filters')
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is FilterRule =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as FilterRule).key === 'string' &&
            typeof (item as FilterRule).condition === 'string' &&
            (typeof (item as FilterRule).value === 'string' ||
              typeof (item as FilterRule).value === 'number'),
        )
      }
    } catch {
      // 忽略非法 filters 参数
    }
  }
  const list: FilterRule[] = []
  if (params.get('commissionPending') === '1') {
    // 与后端 getOverride 的待确认佣金统计口径保持一致
    list.push({ key: 'status', condition: '!=', value: 0 })
    list.push({ key: 'status', condition: '!=', value: 2 })
    list.push({ key: 'commission_status', condition: '=', value: 0 })
    list.push({ key: 'invite_user_id', condition: '!=', value: 0 })
    list.push({ key: 'commission_balance', condition: '>', value: 0 })
  }
  const uid = params.get('userId') || params.get('user_id')
  if (uid?.trim()) list.push({ key: 'user_id', condition: '=', value: uid.trim() })
  return list
}

const ORDERS_COLUMN_OPTIONS: TableColumnOption[] = [
  { key: 'id', label: 'ID' },
  { key: 'trade_no', label: '订单号' },
  { key: 'type', label: '类型' },
  { key: 'plan', label: '订阅计划' },
  { key: 'period', label: '周期' },
  { key: 'total_amount', label: '支付金额' },
  { key: 'status', label: '订单状态' },
  { key: 'commission_balance', label: '佣金金额' },
  { key: 'commission_status', label: '佣金状态' },
  { key: 'created_at', label: '创建时间' },
]

export default function OrdersPage() {
  const tablePrefs = useTablePrefs('orders', ORDERS_COLUMN_OPTIONS)
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { message } = AntdApp.useApp()
  const [searchParams, setSearchParams] = useSearchParams()

  const initialParams = useRef<URLSearchParams | null>(null)
  if (!initialParams.current) initialParams.current = new URLSearchParams(searchParams)
  const initial = initialParams.current
  const initialPageSizeRaw = Number(initial.get('page_size'))
  const initialPageSizeValue = [10, 20, 50, 100, 150].includes(initialPageSizeRaw)
    ? initialPageSizeRaw
    : 10
  const initialPageValue = Math.max(1, Number(initial.get('page')) || 1)

  const [items, setItems] = useState<Order[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(initialPageValue)
  const [pageSize, setPageSize] = useState(initialPageSizeValue)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [plans, setPlans] = useState<Plan[]>([])
  const [appliedFilters, setAppliedFilters] = useState<FilterRule[]>(() => parseOrdersFilters(initial))
  const { pendingIds, isPending, setPending } = usePendingIds<string>()

  const requestSeq = useRef(0)

  const load = useCallback(
    async (options?: { filters?: FilterRule[]; nextPage?: number; nextPageSize?: number }) => {
      const seq = ++requestSeq.current
      const targetPage = options?.nextPage ?? page
      const targetSize = options?.nextPageSize ?? pageSize
      const filters = options?.filters ?? appliedFilters
      setLoading(true)
      setError('')
      try {
        const result = await fetchOrders({
          current: targetPage,
          pageSize: targetSize,
          filter: filters,
        })
        if (seq !== requestSeq.current) return
        setItems(result.data)
        setTotal(result.total)
        setPage(targetPage)
        setPageSize(targetSize)
      } catch (err) {
        if (seq !== requestSeq.current) return
        setError(errorMessage(err) || '订单加载失败')
        setItems([])
        setTotal(0)
      } finally {
        if (seq === requestSeq.current) setLoading(false)
      }
    },
    [appliedFilters, page, pageSize],
  )

  const patchQuery = useCallback(
    (updates: Record<string, string | number | null | undefined>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [key, value] of Object.entries(updates)) {
            if (value === null || value === undefined || value === '') next.delete(key)
            else next.set(key, String(value))
          }
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const filterKeys = useMemo<FilterKey[]>(
    () => [
      { key: 'trade_no', title: '订单号', condition: ['模糊', '='] },
      {
        key: 'status',
        title: '订单状态',
        condition: ['=', '!='],
        type: 'select',
        options: [
          { label: '未支付', value: 0 },
          { label: '已支付', value: 1 },
          { label: '已取消', value: 2 },
          { label: '已完成', value: 3 },
          { label: '已折抵', value: 4 },
        ],
      },
      {
        key: 'commission_status',
        title: '佣金状态',
        condition: ['='],
        type: 'select',
        options: [
          { label: '待确认', value: 0 },
          { label: '发放中', value: 1 },
          { label: '已发放', value: 2 },
          { label: '无效', value: 3 },
        ],
      },
      { key: 'user_id', title: '用户ID', condition: ['='] },
      { key: 'invite_user_id', title: '邀请人ID', condition: ['=', '!='] },
      { key: 'callback_no', title: '回调单号', condition: ['模糊'] },
      { key: 'commission_balance', title: '佣金金额', condition: ['>', '<', '=', '!=', '>=', '<='] },
    ],
    [],
  )

  const applyFilters = useCallback(
    (next: FilterRule[]) => {
      const normalized = normalizeCommissionFilters(next)
      setAppliedFilters(normalized)
      setPage(1)
      patchQuery({
        filters: normalized.length ? JSON.stringify(normalized) : null,
        commissionPending: null,
        userId: null,
        user_id: null,
        page: null,
      })
      void load({ filters: normalized, nextPage: 1 })
    },
    [load, patchQuery],
  )

  const refresh = () => {
    setAppliedFilters([])
    setPage(1)
    patchQuery({
      filters: null,
      commissionPending: null,
      userId: null,
      user_id: null,
      page: null,
    })
    void load({ filters: [], nextPage: 1 })
  }

  useEffect(() => {
    void fetchPlans().then(setPlans).catch(() => setPlans([]))
    void load()
    return () => {
      requestSeq.current += 1
    }
    // 初始加载读取 URL 参数
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtersParam = searchParams.get('filters') || ''
  const pendingParam = searchParams.get('commissionPending') || ''
  const userParam = searchParams.get('userId') || searchParams.get('user_id') || ''
  const queryKey = `${filtersParam}|${pendingParam}|${userParam}`
  const queryKeyRef = useRef(queryKey)
  useEffect(() => {
    if (queryKeyRef.current === queryKey) return
    queryKeyRef.current = queryKey
    const next = parseOrdersFilters(new URLSearchParams(searchParams))
    if (JSON.stringify(next) === JSON.stringify(appliedFilters)) return
    setAppliedFilters(next)
    setPage(1)
    void load({ filters: next, nextPage: 1 })
    // 仅在外部 query 参数变化时重新应用
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey])

  const planMap = useMemo(() => new Map(plans.map((plan) => [plan.id, plan.name])), [plans])

  // ================= 详情抽屉 =================
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailOrder, setDetailOrder] = useState<Order | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailId, setDetailId] = useState<number | null>(null)

  const loadDetail = useCallback(async (id: number) => {
    setDetailLoading(true)
    try {
      const result = await fetchOrderDetail(id)
      try {
        const [user, invite] = await Promise.all([
          fetchUserDetail(result.user_id),
          result.invite_user_id
            ? fetchUserDetail(result.invite_user_id).catch(() => null)
            : Promise.resolve(null),
        ])
        if (user?.email) result.user_email = user.email
        if (invite?.email) result.invite_user_email = invite.email
      } catch {
        // 用户信息补全失败不影响订单展示
      }
      setDetailOrder(result)
      return result
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const openDetail = (order: Order) => {
    setDetailId(order.id)
    setDetailOrder(null)
    setDetailOpen(true)
    void loadDetail(order.id)
  }

  const refreshAfterAction = async () => {
    await load()
    if (detailOpen && detailId) await loadDetail(detailId)
  }

  // ================= 操作 =================
  const handlePaid = async (order: Order) => {
    const key = `${order.trade_no}:paid`
    if (isPending(key)) return
    setPending(key, true)
    try {
      await markOrderPaid(order.trade_no)
      message.success('订单已标记支付')
      await refreshAfterAction()
    } catch (err) {
      message.error(errorMessage(err) || '标记支付失败')
    } finally {
      setPending(key, false)
    }
  }

  const handleCancel = async (order: Order) => {
    const key = `${order.trade_no}:cancel`
    if (isPending(key)) return
    setPending(key, true)
    try {
      await cancelOrder(order.trade_no)
      message.success('订单已取消')
      await refreshAfterAction()
    } catch (err) {
      message.error(errorMessage(err) || '取消订单失败')
    } finally {
      setPending(key, false)
    }
  }

  const handleCommission = async (order: Order, status: number) => {
    const key = `${order.trade_no}:commission`
    if (isPending(key)) return
    setPending(key, true)
    try {
      await updateOrderCommission(order.trade_no, status)
      message.success('佣金状态已更新')
      await refreshAfterAction()
    } catch (err) {
      message.error(errorMessage(err) || '佣金状态更新失败')
    } finally {
      setPending(key, false)
    }
  }

  // ================= 分配订单 =================
  const [assignOpen, setAssignOpen] = useState(false)
  const [assignLoading, setAssignLoading] = useState(false)
  const [assignForm] = Form.useForm<{ email: string; plan_id: number; period: string; total_amount: number }>()

  const openAssign = () => {
    assignForm.setFieldsValue({
      email: '',
      plan_id: plans[0]?.id,
      period: 'month_price',
      total_amount: 0,
    })
    setAssignOpen(true)
  }

  const submitAssign = async () => {
    try {
      const values = await assignForm.validateFields()
      setAssignLoading(true)
      await assignOrder({
        email: values.email.trim(),
        plan_id: values.plan_id,
        period: values.period,
        total_amount: Math.round(Number(values.total_amount || 0) * 100),
      })
      message.success('订单已分配')
      setAssignOpen(false)
      await load()
    } catch (err) {
      if ((err as { errorFields?: unknown }).errorFields) return
      message.error(errorMessage(err) || '分配失败')
    } finally {
      setAssignLoading(false)
    }
  }

  const commissionMenu = (order: Order): MenuProps['items'] => {
    const current = Number(order.commission_status)
    return [
      { key: '0', label: '待确认', disabled: current === 0 },
      { key: '1', label: '有效', disabled: current === 1 },
      { key: '3', label: '无效', disabled: current === 3 },
    ]
  }

  const renderOrderStatus = (order: Order) => {
    const status = Number(order.status)
    const label = orderStatus(status).label
    const tone = orderTone(status)
    if (status !== 0) {
      return <StatusTag tone={tone}>{label}</StatusTag>
    }
    const statusPending =
      pendingIds.has(`${order.trade_no}:paid`) || pendingIds.has(`${order.trade_no}:cancel`)
    return (
      <div className="v2-mobile-card-inline" onClick={(event) => event.stopPropagation()}>
        <Dropdown
          trigger={['click']}
          disabled={statusPending}
          menu={{
            items: [
              { key: 'paid', label: '已支付' },
              { key: 'cancel', label: '取消' },
            ],
            onClick: ({ key, domEvent }) => {
              domEvent.stopPropagation()
              if (key === 'paid') void handlePaid(order)
              if (key === 'cancel') void handleCancel(order)
            },
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              cursor: statusPending ? 'default' : 'pointer',
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <StatusTag tone="warning">{label}</StatusTag>
            {statusPending ? (
              <LoadingOutlined style={{ fontSize: 12 }} />
            ) : (
              <DownOutlined style={{ fontSize: 10, color: 'var(--v2-text-tertiary)' }} />
            )}
          </span>
        </Dropdown>
      </div>
    )
  }

  const renderCommissionStatus = (order: Order) => {
    if (!hasOrderCommission(order)) {
      return <span className="v2-cell-sub" style={{ marginTop: 0 }}>—</span>
    }
    const current = Number(order.commission_status)
    const tag = (
      <StatusTag tone={commissionTone(current)}>
        {commissionStatus(current).label}
      </StatusTag>
    )
    if (current === 2) return tag
    const commissionPending = pendingIds.has(`${order.trade_no}:commission`)
    return (
      <div className="v2-mobile-card-inline" onClick={(event) => event.stopPropagation()}>
        <Dropdown
          trigger={['click']}
          disabled={commissionPending}
          menu={{
            items: commissionMenu(order),
            onClick: ({ key, domEvent }) => {
              domEvent.stopPropagation()
              void handleCommission(order, Number(key))
            },
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              cursor: commissionPending ? 'default' : 'pointer',
            }}
            onClick={(event) => event.stopPropagation()}
          >
            {tag}
            {commissionPending ? (
              <LoadingOutlined style={{ fontSize: 12 }} />
            ) : (
              <DownOutlined style={{ fontSize: 10, color: 'var(--v2-text-tertiary)' }} />
            )}
          </span>
        </Dropdown>
      </div>
    )
  }

  const handlePageChange = (nextPage: number, nextSize: number) => {
    const targetPage = nextSize !== pageSize ? 1 : nextPage
    setPage(targetPage)
    setPageSize(nextSize)
    patchQuery({
      page: targetPage === 1 ? null : targetPage,
      page_size: nextSize === 10 ? null : nextSize,
    })
    void load({
      nextPage: targetPage,
      nextPageSize: nextSize,
    })
  }

  const columns: TableColumnsType<Order> = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 56,
      fixed: 'left',
      render: (value: number) => <span className="v2-id-text">{value}</span>,
    },
    {
      title: '订单号',
      key: 'trade_no',
      width: 186,
      render: (_, order) => (
        <button
          type="button"
          className="v2-mono-link"
          onClick={(event) => {
            event.stopPropagation()
            openDetail(order)
          }}
        >
          {order.trade_no}
        </button>
      ),
    },
    {
      title: '类型',
      key: 'type',
      width: 68,
      render: (_, order) => ORDER_TYPE[order.type] || '未知类型',
    },
    {
      title: '订阅计划',
      key: 'plan',
      width: 128,
      render: (_, order) => (
        <Typography.Text ellipsis style={{ maxWidth: 100 }}>
          {orderPlanText(order, planMap)}
        </Typography.Text>
      ),
    },
    {
      title: '周期',
      key: 'period',
      width: 76,
      render: (_, order) => orderPeriodText(order),
    },
    {
      title: '支付金额',
      key: 'total_amount',
      width: 102,
      render: (_, order) => (
        <span className="v2-num-cell" style={{ fontWeight: 600 }}>
          {formatMoney(order.total_amount)}
        </span>
      ),
    },
    {
      title: (
        <Tooltip placement="top" title="标记为[已支付]后将会由系统进行开通后并完成">
          <span>
            订单状态 <QuestionCircleOutlined style={{ fontSize: 12 }} />
          </span>
        </Tooltip>
      ),
      key: 'status',
      width: 166,
      render: (_, order) => renderOrderStatus(order),
    },
    {
      title: '佣金金额',
      key: 'commission_balance',
      width: 92,
      render: (_, order) =>
        hasOrderCommission(order) ? (
          <span className="v2-num-cell">{formatMoney(order.commission_balance)}</span>
        ) : (
          <span className="v2-cell-sub" style={{ marginTop: 0 }}>—</span>
        ),
    },
    {
      title: (
        <Tooltip placement="top" title="标记为[有效]后将会由系统处理后发放到用户并完成">
          <span>
            佣金状态 <QuestionCircleOutlined style={{ fontSize: 12 }} />
          </span>
        </Tooltip>
      ),
      key: 'commission_status',
      width: 128,
      render: (_, order) => renderCommissionStatus(order),
    },
    {
      title: '创建时间',
      key: 'created_at',
      width: 132,
      render: (_, order) => (
        <span className="v2-num-cell" style={{ color: 'var(--v2-text-tertiary)', fontSize: 12 }}>
          {formatDate(order.created_at)}
        </span>
      ),
    },
  ]

  return (
    <div>
      {error ? <div className="v2-alert v2-alert-danger">{error}</div> : null}

      <div className="v2-block">
        <div className="v2-block-toolbar">
          <FilterDrawer value={appliedFilters} keys={filterKeys} onOk={applyFilters} />
          <Button type="primary" icon={<PlusOutlined />} onClick={openAssign}>
            添加订单
          </Button>
          <div className="v2-block-toolbar-right">
            {isMobile ? null : (
              <TableSettings
                columns={ORDERS_COLUMN_OPTIONS}
                hiddenKeys={tablePrefs.hiddenKeys}
                density={tablePrefs.density}
                onToggleColumn={tablePrefs.toggleColumn}
                onDensityChange={tablePrefs.setDensity}
                onReset={tablePrefs.reset}
              />
            )}
            <RefreshButton loading={loading} onClick={refresh} />
          </div>
        </div>

        {loading && !items.length ? (
          <TableSkeleton rows={6} />
        ) : isMobile ? (
          <MobileCardList busy={loading}>
            {items.length ? (
              items.map((order) => (
                <div key={order.id} className="v2-mobile-card">
                  <div className="v2-mobile-card-head">
                    <button
                      type="button"
                      className="v2-mono-link v2-mobile-card-title"
                      title={order.trade_no}
                      onClick={() => openDetail(order)}
                    >
                      {order.trade_no}
                    </button>
                    {renderOrderStatus(order)}
                  </div>
                  <div className="v2-mobile-card-meta">
                    <span className="v2-id-text">ID {order.id}</span>
                    <span>{ORDER_TYPE[order.type] || '未知类型'}</span>
                    <span>{orderPeriodText(order)}</span>
                  </div>
                  <div className="v2-mobile-card-grid">
                    <div>
                      <span>订阅计划</span>
                      <strong>{orderPlanText(order, planMap)}</strong>
                    </div>
                    <div>
                      <span>支付金额</span>
                      <strong>{formatMoney(order.total_amount)}</strong>
                    </div>
                    <div>
                      <span>佣金金额</span>
                      <strong>
                        {hasOrderCommission(order)
                          ? formatMoney(order.commission_balance)
                          : '—'}
                      </strong>
                    </div>
                    {hasOrderCommission(order) ? (
                      <div>
                        <span>佣金状态</span>
                        {renderCommissionStatus(order)}
                      </div>
                    ) : null}
                  </div>
                  <div className="v2-mobile-card-foot">
                    <span className="v2-mobile-card-sub">
                      创建 {formatDate(order.created_at)}
                    </span>
                    <Button
                      type="link"
                      size="small"
                      style={{ padding: 0, height: 'auto', fontSize: 13 }}
                      onClick={() => openDetail(order)}
                    >
                      查看详情
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <TableEmpty
                description="没有找到订单，尝试调整筛选条件"
                action={
                  <Button size="small" icon={<PlusOutlined />} onClick={openAssign}>
                    添加订单
                  </Button>
                }
              />
            )}
            <div className="v2-mobile-pagination">
              <Pagination
                size="small"
                current={page}
                pageSize={pageSize}
                total={total}
                showSizeChanger
                showTotal={(value) => `共 ${value} 条`}
                onChange={handlePageChange}
              />
            </div>
          </MobileCardList>
        ) : (
        <Table<Order>
          size={tablePrefs.density === 'small' ? 'small' : 'middle'}
          rowKey="id"
          columns={tablePrefs.filterColumns(columns)}
          dataSource={items}
          loading={loading}
          scroll={{ x: 1134 }}
          locale={{
            emptyText: (
              <TableEmpty
                description="没有找到订单，尝试调整筛选条件"
                action={
                  <Button size="small" icon={<PlusOutlined />} onClick={openAssign}>
                    添加订单
                  </Button>
                }
              />
            ),
          }}
          onRow={(record) => ({
            onClick: () => openDetail(record),
            className: 'v2-row-clickable',
            tabIndex: 0,
            'aria-label': `查看订单 ${record.trade_no} 详情`,
            onKeyDown: (event) => {
              if (event.target !== event.currentTarget) return
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                openDetail(record)
              }
            },
          })}
          styles={{
            pagination: { root: { margin: '12px 0', padding: '0 16px' } },
          }}
          pagination={{
            current: page,
            pageSize,
            total,
            size: 'small',
            showSizeChanger: true,
            showTotal: (value) => `共 ${value} 条`,
            onChange: handlePageChange,
          }}
        />
        )}
      </div>

      <Modal
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        footer={null}
        width={{ xs: '100vw', md: 480 }}
        style={{ maxWidth: '100vw', margin: '0 auto' }}
        centered
        destroyOnHidden
        title="订单信息"
      >
        {detailLoading && !detailOrder ? (
          <Skeleton active paragraph={{ rows: 8 }} />
        ) : detailOrder ? (
          <>
            <Descriptions column={1} size="small" bordered styles={{ label: { width: 120 } }}>
              <Descriptions.Item label="邮箱">
                <Button
                  type="link"
                  size="small"
                  style={{ padding: 0, height: 'auto' }}
                  onClick={() => {
                    if (detailOrder.user_email) navigate(`/users?q=${encodeURIComponent(detailOrder.user_email)}`)
                  }}
                >
                  {detailOrder.user_email || `#${detailOrder.user_id}`}
                </Button>
              </Descriptions.Item>
              <Descriptions.Item label="订单号">{detailOrder.trade_no}</Descriptions.Item>
              <Descriptions.Item label="订单周期">{orderPeriodText(detailOrder)}</Descriptions.Item>
              <Descriptions.Item label="订单状态">
                {orderStatus(detailOrder.status).label}
              </Descriptions.Item>
              <Descriptions.Item label="订阅计划">{orderPlanText(detailOrder, planMap)}</Descriptions.Item>
              <Descriptions.Item label="回调单号">{detailOrder.callback_no || '-'}</Descriptions.Item>
            </Descriptions>

            <Divider style={{ margin: '16px 0' }} />

            <Descriptions column={1} size="small" bordered styles={{ label: { width: 120 } }}>
              <Descriptions.Item label="支付金额">{formatMoney(detailOrder.total_amount)}</Descriptions.Item>
              <Descriptions.Item label="余额支付">{formatMoney(detailOrder.balance_amount)}</Descriptions.Item>
              <Descriptions.Item label="优惠金额">{formatMoney(detailOrder.discount_amount)}</Descriptions.Item>
              <Descriptions.Item label="退回金额">{formatMoney(detailOrder.refund_amount)}</Descriptions.Item>
              <Descriptions.Item label="折抵金额">{formatMoney(detailOrder.surplus_amount)}</Descriptions.Item>
            </Descriptions>

            <Divider style={{ margin: '16px 0' }} />

            <Descriptions column={1} size="small" bordered styles={{ label: { width: 120 } }}>
              <Descriptions.Item label="创建时间">{formatOrderDetailTime(detailOrder.created_at)}</Descriptions.Item>
              <Descriptions.Item label="更新时间">{formatOrderDetailTime(detailOrder.updated_at)}</Descriptions.Item>
            </Descriptions>

            {(detailOrder.invite_user_id && Number(detailOrder.status) === 3) ||
            hasOrderCommission(detailOrder) ? (
              <>
                <Divider style={{ margin: '16px 0' }} />
                <Descriptions column={1} size="small" bordered styles={{ label: { width: 120 } }}>
                  {detailOrder.invite_user_id && Number(detailOrder.status) === 3 ? (
                    <Descriptions.Item label="邀请人">
                      {detailOrder.invite_user_email ? (
                        <Tooltip title="查看TA邀请的人">
                          <Button
                            type="link"
                            size="small"
                            style={{ padding: 0, height: 'auto' }}
                            onClick={() =>
                              navigate(
                                `/users?filters=${encodeURIComponent(
                                  JSON.stringify([
                                    { key: 'invite_by_email', condition: '模糊', value: detailOrder.invite_user_email },
                                  ]),
                                )}`,
                              )
                            }
                          >
                            {detailOrder.invite_user_email}
                          </Button>
                        </Tooltip>
                      ) : (
                        `#${detailOrder.invite_user_id}`
                      )}
                    </Descriptions.Item>
                  ) : null}
                  {hasOrderCommission(detailOrder) ? (
                    <Descriptions.Item label="佣金金额">
                      {formatMoney(detailOrder.commission_balance)}
                    </Descriptions.Item>
                  ) : null}
                  {hasOrderCommission(detailOrder) && detailOrder.actual_commission_balance ? (
                    <Descriptions.Item label="实际发放">
                      {formatMoney(detailOrder.actual_commission_balance)}
                    </Descriptions.Item>
                  ) : null}
                  {hasOrderCommission(detailOrder) ? (
                    <Descriptions.Item label="佣金状态">
                      <StatusTag tone={commissionTone(Number(detailOrder.commission_status))}>
                        {commissionStatus(detailOrder.commission_status).label}
                      </StatusTag>
                    </Descriptions.Item>
                  ) : null}
                </Descriptions>
              </>
            ) : null}
          </>
        ) : (
          <Typography.Text type="secondary">未找到订单</Typography.Text>
        )}
      </Modal>

      <Modal
        open={assignOpen}
        onCancel={() => setAssignOpen(false)}
        onOk={() => void submitAssign()}
        confirmLoading={assignLoading}
        okText="创建订单"
        cancelText="取消"
        title="添加订单"
      >
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          为指定用户手动创建订单，适用于线下收款或补偿场景。
        </Typography.Paragraph>
        <Form form={assignForm} layout="vertical" requiredMark={false}>
          <Form.Item
            name="email"
            label="用户邮箱"
            rules={[
              { required: true, message: '请输入用户邮箱' },
              { type: 'email', message: '邮箱格式不正确' },
            ]}
          >
            <Input placeholder="user@example.com" />
          </Form.Item>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="plan_id" label="套餐" rules={[{ required: true, message: '请选择套餐' }]}>
                <Select
                  placeholder="选择套餐"
                  options={plans.map((plan) => ({ label: plan.name, value: plan.id }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="period" label="周期" rules={[{ required: true, message: '请选择周期' }]}>
                <Select options={PERIOD_OPTIONS} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="total_amount" label="订单金额（元）">
            <InputNumber style={{ width: '100%' }} min={0} step={0.01} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

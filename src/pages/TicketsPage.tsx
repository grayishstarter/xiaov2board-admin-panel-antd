import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import {
  App as AntdApp,
  Button,
  Drawer,
  Flex,
  Grid,
  Input,
  Pagination,
  Segmented,
  Select,
  Skeleton,
  Table,
  Typography,
  type TableColumnsType,
} from 'antd'
import {
  AccountBookOutlined,
  ArrowDownOutlined,
  LineChartOutlined,
  SearchOutlined,
  SendOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { closeTicket, fetchTicketDetail, fetchTickets, replyTicket } from '@/api/tickets'
import { fetchUserDetail } from '@/api/users'
import MobileCardList from '@/components/MobileCardList'
import TicketMessageContent from '@/components/tickets/TicketMessageContent'
import RefreshButton from '@/components/RefreshButton'
import RowTextActions from '@/components/RowTextActions'
import StatusTag, { type StatusTone } from '@/components/StatusTag'
import TableEmpty from '@/components/TableEmpty'
import TableSkeleton from '@/components/TableSkeleton'
import { usePolling } from '@/hooks/usePolling'
import { useResponsiveDrawerSize } from '@/hooks/useResponsiveDrawerSize'
import { errorMessage } from '@/lib/http'
import { formatClock, formatDate } from '@/lib/format'
import type { Ticket, TicketDetail, User } from '@/types/api'
import TableSettings from '@/components/TableSettings'
import { useTablePrefs, type TableColumnOption } from '@/hooks/useTablePrefs'

const UserTrafficModal = lazy(() => import('@/components/users/UserTrafficModal'))
const UserEditDrawer = lazy(() => import('@/components/users/UserEditDrawer'))

const DETAIL_POLL_INTERVAL_MS = 10_000

const LEVEL_MAP: Record<number, { label: string; tone: StatusTone }> = {
  0: { label: '低', tone: 'neutral' },
  1: { label: '中', tone: 'warning' },
  2: { label: '高', tone: 'danger' },
}

function levelInfo(level: number): { label: string; tone: StatusTone } {
  return LEVEL_MAP[Number(level)] || { label: `等级 ${level}`, tone: 'neutral' }
}

/** 比较工单详情是否变化，轮询返回相同数据时复用旧 state，避免无意义重渲染 */
function isSameTicketDetail(prev: TicketDetail, next: TicketDetail): boolean {
  const { message: prevMessages, ...prevRest } = prev
  const { message: nextMessages, ...nextRest } = next
  if (JSON.stringify(prevRest) !== JSON.stringify(nextRest)) return false
  if (prevMessages.length !== nextMessages.length) return false
  for (let index = 0; index < prevMessages.length; index += 1) {
    const a = prevMessages[index]
    const b = nextMessages[index]
    if (
      a.id !== b.id ||
      a.user_id !== b.user_id ||
      a.message !== b.message ||
      a.is_me !== b.is_me ||
      a.created_at !== b.created_at ||
      a.updated_at !== b.updated_at
    ) {
      return false
    }
  }
  return true
}

const TICKETS_COLUMN_OPTIONS: TableColumnOption[] = [
  { key: 'id', label: '#' },
  { key: 'subject', label: '主题' },
  { key: 'level', label: '级别' },
  { key: 'reply_status', label: '工单状态' },
  { key: 'created_at', label: '创建时间' },
  { key: 'updated_at', label: '最后回复' },
]

export default function TicketsPage() {
  const tablePrefs = useTablePrefs('tickets', TICKETS_COLUMN_OPTIONS)
  const navigate = useNavigate()
  const { message, modal } = AntdApp.useApp()
  const screens = Grid.useBreakpoint()
  const isDesktop = screens.md ?? window.innerWidth >= 768
  const drawerSize = useResponsiveDrawerSize('detail')
  const coarsePointer =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches
  const mobileKeyboardMode = !isDesktop || coarsePointer

  const [searchParams, setSearchParams] = useSearchParams()
  const initialParams = useRef<URLSearchParams | null>(null)
  if (!initialParams.current) initialParams.current = new URLSearchParams(searchParams)
  const initial = initialParams.current

  const [tickets, setTickets] = useState<Ticket[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(() => Math.max(1, Number(initial.get('page')) || 1))
  const [pageSize, setPageSize] = useState(() => Number(initial.get('page_size')) || 10)
  const [statusTab, setStatusTab] = useState(initial.get('status') ?? '0')
  const [replyFilter, setReplyFilter] = useState(
    initial.get('status') === '1' ? 'all' : (initial.get('reply') ?? 'all'),
  )
  const [emailSearch, setEmailSearch] = useState(initial.get('email') ?? '')
  const [sortState, setSortState] = useState<{
    field: 'created_at' | 'updated_at'
    order: 'ascend' | 'descend'
  } | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [detailOpen, setDetailOpen] = useState(false)
  const [userEditOpen, setUserEditOpen] = useState(false)
  const [activeId, setActiveId] = useState<number | null>(null)
  const [detail, setDetail] = useState<TicketDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [userInfo, setUserInfo] = useState<User | null>(null)
  const [replyText, setReplyText] = useState('')
  const [replying, setReplying] = useState(false)
  const [hasNewMessage, setHasNewMessage] = useState(false)
  const [trafficOpen, setTrafficOpen] = useState(false)
  const [viewportBox, setViewportBox] = useState<{ height: number; top: number } | null>(null)
  const messagesRef = useRef<HTMLDivElement | null>(null)
  const shouldStickBottomRef = useRef(true)
  const lastScrolledTicketRef = useRef<number | null>(null)
  const lastMessageIdRef = useRef<number | null>(null)
  const emailTimer = useRef<number | null>(null)
  const requestSeq = useRef(0)
  const detailSeq = useRef(0)
  const detailLoadingRef = useRef(false)
  const activeIdRef = useRef<number | null>(null)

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

  const load = useCallback(
    async (options?: {
      nextPage?: number
      nextPageSize?: number
      status?: string
      reply?: string
      email?: string
    }) => {
      const seq = ++requestSeq.current
      const targetPage = options?.nextPage ?? page
      const targetSize = options?.nextPageSize ?? pageSize
      const status = options?.status ?? statusTab
      const reply = options?.reply ?? replyFilter
      const email = options?.email ?? emailSearch
      setLoading(true)
      setError('')
      try {
        const result = await fetchTickets({
          current: targetPage,
          pageSize: targetSize,
          status: Number(status),
          // 已关闭工单不再按回复状态筛选
          reply_status: status === '1' || reply === 'all' ? undefined : [Number(reply)],
          email: email.trim() || undefined,
        })
        if (seq !== requestSeq.current) return
        setTickets(result.data)
        setTotal(result.total)
        setPage(targetPage)
        setPageSize(targetSize)
      } catch (err) {
        if (seq !== requestSeq.current) return
        setError(errorMessage(err) || '工单加载失败')
      } finally {
        if (seq === requestSeq.current) setLoading(false)
      }
    },
    [emailSearch, page, pageSize, replyFilter, statusTab],
  )

  useEffect(() => {
    void load()
    return () => {
      // 卸载时让进行中的列表请求结果失效
      requestSeq.current += 1
    }
    // 初始加载读取 URL 参数
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    return () => {
      if (emailTimer.current) window.clearTimeout(emailTimer.current)
    }
  }, [])

  const changeStatus = (value: string) => {
    setStatusTab(value)
    if (value === '1') setReplyFilter('all')
    setPage(1)
    patchQuery({
      status: value === '0' ? null : value,
      reply: value === '1' ? null : replyFilter === 'all' ? null : replyFilter,
      email: emailSearch || null,
      page: null,
    })
    void load({ nextPage: 1, status: value, reply: value === '1' ? 'all' : replyFilter })
  }

  const changeReplyFilter = (value: string) => {
    setReplyFilter(value)
    setPage(1)
    patchQuery({ status: statusTab === '0' ? null : statusTab, reply: value === 'all' ? null : value, email: emailSearch || null, page: null })
    void load({ nextPage: 1, reply: value })
  }

  const onEmailChange = (value: string) => {
    setEmailSearch(value)
    if (emailTimer.current) window.clearTimeout(emailTimer.current)
    emailTimer.current = window.setTimeout(() => {
      setPage(1)
      patchQuery({ email: value.trim() || null, page: null })
      void load({ nextPage: 1, email: value })
    }, 300)
  }

  const loadDetail = useCallback(async (id: number) => {
    const seq = ++detailSeq.current
    detailLoadingRef.current = true
    setDetailLoading(true)
    try {
      const result = await fetchTicketDetail(id)
      if (seq !== detailSeq.current) return undefined
      setDetail((prev) => (prev && isSameTicketDetail(prev, result) ? prev : result))
      return result
    } finally {
      if (seq === detailSeq.current) {
        detailLoadingRef.current = false
        setDetailLoading(false)
      }
    }
  }, [])

  const openDetail = (ticket: Ticket) => {
    activeIdRef.current = ticket.id
    shouldStickBottomRef.current = true
    lastScrolledTicketRef.current = null
    lastMessageIdRef.current = null
    setActiveId(ticket.id)
    setDetailOpen(true)
    setUserEditOpen(false)
    setHasNewMessage(false)
    setDetail(null)
    setUserInfo(null)
    setReplyText('')
    void loadDetail(ticket.id).catch(() => undefined)
    void fetchUserDetail(ticket.user_id)
      .then((info) => {
        if (activeIdRef.current === ticket.id) setUserInfo(info)
      })
      .catch(() => {
        if (activeIdRef.current === ticket.id) setUserInfo(null)
      })
  }

  const openUserEdit = async (ticketDetail: TicketDetail) => {
    if (!userInfo) {
      try {
        const info = await fetchUserDetail(ticketDetail.user_id)
        if (activeIdRef.current !== ticketDetail.id) return
        setUserInfo(info)
      } catch (err) {
        message.error(errorMessage(err) || '用户信息加载失败')
        return
      }
    }
    setUserEditOpen(true)
  }

  const openUserOrders = (ticketDetail: TicketDetail) => {
    navigate(`/orders?user_id=${encodeURIComponent(String(ticketDetail.user_id))}`)
  }

  const refreshTicketUserInfo = async (ticketDetail: TicketDetail) => {
    try {
      const info = await fetchUserDetail(ticketDetail.user_id)
      if (activeIdRef.current === ticketDetail.id) setUserInfo(info)
    } catch {
      // 用户详情刷新失败不影响工单继续使用
    }
    if (activeIdRef.current === ticketDetail.id) await loadDetail(ticketDetail.id)
  }

  // 打开详情时轮询刷新：页面可见时运行，窗口聚焦/网络恢复时立即拉取，失败自动退避
  const detailPoll = usePolling(
    () => loadDetail(activeId as number),
    DETAIL_POLL_INTERVAL_MS,
    { enabled: detailOpen && activeId !== null, immediate: false },
  )

  const scrollToLatest = useCallback(() => {
    const el = messagesRef.current
    if (!el) return
    shouldStickBottomRef.current = true
    lastMessageIdRef.current = detail?.message?.[detail.message.length - 1]?.id ?? lastMessageIdRef.current
    setHasNewMessage(false)
    el.scrollTop = el.scrollHeight
  }, [detail])

  // 新消息到达时，仅在首次打开、自己发送回复或用户本就停留在底部时跟随滚动
  const messageCount = detail?.message?.length ?? 0
  const lastMessageId = messageCount ? detail?.message?.[messageCount - 1]?.id : null
  useEffect(() => {
    const el = messagesRef.current
    if (!el) return
    if (activeId !== null && lastScrolledTicketRef.current !== activeId) {
      lastScrolledTicketRef.current = activeId
      shouldStickBottomRef.current = true
      lastMessageIdRef.current = lastMessageId ?? null
      setHasNewMessage(false)
      el.scrollTop = el.scrollHeight
      return
    }
    if (shouldStickBottomRef.current) {
      el.scrollTop = el.scrollHeight
      setHasNewMessage(false)
    } else if (lastMessageIdRef.current !== null && lastMessageId !== lastMessageIdRef.current) {
      setHasNewMessage(true)
    }
    lastMessageIdRef.current = lastMessageId ?? null
  }, [activeId, messageCount, lastMessageId])

  const handleMessagesScroll = () => {
    const el = messagesRef.current
    if (!el) return
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 80
    shouldStickBottomRef.current = atBottom
    if (atBottom) setHasNewMessage(false)
  }

  // 移动端/触屏打开详情时锁定背景滚动，并按可视视口（虚拟键盘）调整抽屉高度
  useEffect(() => {
    if (!detailOpen || !mobileKeyboardMode) {
      setViewportBox(null)
      return
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const vv = window.visualViewport
    const syncViewport = () => {
      const height = Math.round(vv?.height ?? window.innerHeight)
      const top = Math.round(vv?.offsetTop ?? 0)
      setViewportBox((prev) =>
        prev && prev.height === height && prev.top === top ? prev : { height, top },
      )
    }
    syncViewport()
    vv?.addEventListener('resize', syncViewport)
    vv?.addEventListener('scroll', syncViewport)
    window.addEventListener('resize', syncViewport)
    return () => {
      document.body.style.overflow = previousOverflow
      vv?.removeEventListener('resize', syncViewport)
      vv?.removeEventListener('scroll', syncViewport)
      window.removeEventListener('resize', syncViewport)
    }
  }, [detailOpen, mobileKeyboardMode])

  const submitReply = async () => {
    if (!activeId) return
    if (!replyText.trim()) {
      message.error('请输入回复内容')
      return
    }
    setReplying(true)
    try {
      await replyTicket({ id: activeId, message: replyText.trim() })
      setReplyText('')
      message.success('回复已发送')
      shouldStickBottomRef.current = true
      await Promise.all([loadDetail(activeId), load()])
    } catch (err) {
      message.error(errorMessage(err) || '回复失败')
    } finally {
      setReplying(false)
    }
  }

  const askClose = (ticket: Ticket) => {
    modal.confirm({
      title: '关闭工单？',
      content: '关闭后用户仍可重新打开；管理员回复也会自动重新打开。',
      okText: '确认关闭',
      cancelText: '取消',
      onOk: async () => {
        try {
          await closeTicket(ticket.id)
          message.success('工单已关闭')
          if (activeId === ticket.id) await loadDetail(ticket.id)
          await load()
        } catch (err) {
          message.error(errorMessage(err) || '关闭失败')
        }
      },
    })
  }

  const handlePageChange = (nextPage: number, nextSize: number) => {
    const targetPage = nextSize !== pageSize ? 1 : nextPage
    setPage(targetPage)
    setPageSize(nextSize)
    patchQuery({
      page: targetPage === 1 ? null : targetPage,
      page_size: nextSize === 10 ? null : nextSize,
    })
    void load({ nextPage: targetPage, nextPageSize: nextSize })
  }

  const sortedTickets = useMemo(() => {
    if (!sortState) return tickets
    return [...tickets].sort((a, b) => {
      const diff = Number(a[sortState.field]) - Number(b[sortState.field])
      if (diff !== 0) return sortState.order === 'ascend' ? diff : -diff
      return Number(a.id) - Number(b.id)
    })
  }, [tickets, sortState])

  const columns: TableColumnsType<Ticket> = [
    {
      title: '#',
      dataIndex: 'id',
      width: 60,
      render: (value: number) => <span className="v2-id-text">{value}</span>,
    },
    {
      title: '主题',
      dataIndex: 'subject',
      render: (value: string, ticket) => (
        <button
          type="button"
          className="v2-subject-link"
          onClick={() => void openDetail(ticket)}
        >
          {value}
        </button>
      ),
    },
    {
      title: '级别',
      dataIndex: 'level',
      width: 70,
      render: (value: number) => {
        const info = levelInfo(value)
        return (
          <StatusTag tone={info.tone} dot={false}>
            {info.label}
          </StatusTag>
        )
      },
    },
    {
      title: '工单状态',
      dataIndex: 'reply_status',
      key: 'reply_status',
      width: 106,
      render: (value: number, ticket: Ticket) => {
        // 已关闭工单只展示关闭状态，不再展示待回复/已回复
        if (Number(ticket.status) === 1) {
          return <StatusTag tone="neutral">已关闭</StatusTag>
        }
        return Number(value) === 1 ? (
          <StatusTag tone="success">已回复</StatusTag>
        ) : (
          <StatusTag tone="warning">待回复</StatusTag>
        )
      },
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 140,
      sorter: true,
      sortOrder: sortState?.field === 'created_at' ? sortState.order : null,
      render: (value: number) => (
        <span className="v2-num-cell" style={{ color: 'var(--v2-text-tertiary)', fontSize: 12 }}>
          {formatDate(value)}
        </span>
      ),
    },
    {
      title: '最后回复',
      dataIndex: 'updated_at',
      key: 'updated_at',
      width: 140,
      sorter: true,
      sortOrder: sortState?.field === 'updated_at' ? sortState.order : null,
      render: (value: number) => (
        <span className="v2-num-cell" style={{ color: 'var(--v2-text-tertiary)', fontSize: 12 }}>
          {formatDate(value)}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 116,
      align: 'right',
      fixed: 'right',
      render: (_, ticket) => (
        <RowTextActions
          items={[
            { key: 'view', label: '查看' },
            { key: 'close', label: '关闭', danger: true, hidden: Number(ticket.status) === 1 },
          ]}
          onAction={(key) => {
            if (key === 'view') void openDetail(ticket)
            if (key === 'close') askClose(ticket)
          }}
        />
      ),
    },
  ]

  const messages = detail?.message || []

  return (
    <div>
      {error ? <div className="v2-alert v2-alert-danger">{error}</div> : null}

      <div className="v2-block">
        <div className="v2-block-toolbar v2-ticket-toolbar">
          <Segmented
            value={Number(statusTab)}
            onChange={(value) => changeStatus(String(value))}
            options={[
              { label: '已开启', value: 0 },
              { label: '已关闭', value: 1 },
            ]}
          />
          <div className="v2-block-toolbar-right">
            {isDesktop ? (
              <TableSettings
                columns={TICKETS_COLUMN_OPTIONS}
                hiddenKeys={tablePrefs.hiddenKeys}
                density={tablePrefs.density}
                onToggleColumn={tablePrefs.toggleColumn}
                onDensityChange={tablePrefs.setDensity}
                onReset={tablePrefs.reset}
              />
            ) : null}
            {Number(statusTab) !== 1 ? (
              <Select
                value={replyFilter}
                aria-label="回复状态筛选"
                onChange={changeReplyFilter}
                style={{ width: isDesktop ? 140 : 112 }}
                options={[
                  { label: '全部回复状态', value: 'all' },
                  { label: '待回复', value: '0' },
                  { label: '已回复', value: '1' },
                ]}
              />
            ) : null}
            <Input
              allowClear
              className="v2-ticket-search"
              prefix={<SearchOutlined />}
              placeholder="输入邮箱搜索"
              aria-label="搜索用户邮箱"
              value={emailSearch}
              onChange={(event) => onEmailChange(event.target.value)}
            />
            <RefreshButton loading={loading} onClick={() => void load()} />
          </div>
        </div>
        {!isDesktop ? (
          <MobileCardList busy={loading && sortedTickets.length > 0}>
            {loading && !tickets.length ? (
              <Skeleton active paragraph={{ rows: 5 }} />
            ) : sortedTickets.length ? (
              sortedTickets.map((ticket) => {
                const level = levelInfo(ticket.level)
                return (
                  <div key={ticket.id} className="v2-mobile-card">
                    <div className="v2-mobile-card-head">
                      <button
                        type="button"
                        className="v2-subject-link v2-mobile-card-title"
                        onClick={() => void openDetail(ticket)}
                      >
                        {ticket.subject}
                      </button>
                    </div>
                    <div className="v2-mobile-card-meta">
                      <span className="v2-id-text">#{ticket.id}</span>
                      <StatusTag tone={level.tone} dot={false}>
                        {level.label}
                      </StatusTag>
                      {Number(ticket.status) === 1 ? (
                        <StatusTag tone="neutral">已关闭</StatusTag>
                      ) : (
                        <StatusTag tone={Number(ticket.reply_status) === 1 ? 'success' : 'warning'}>
                          {Number(ticket.reply_status) === 1 ? '已回复' : '待回复'}
                        </StatusTag>
                      )}
                    </div>
                    <div className="v2-mobile-card-grid">
                      <div>
                        <span>创建时间</span>
                        <strong>{formatDate(ticket.created_at)}</strong>
                      </div>
                      <div>
                        <span>最后回复</span>
                        <strong>{formatDate(ticket.updated_at)}</strong>
                      </div>
                    </div>
                    <div className="v2-mobile-card-foot">
                      <span />
                      <span className="v2-row-actions">
                        <Button
                          type="link"
                          size="small"
                          style={{ padding: 0, height: 'auto', fontSize: 13 }}
                          onClick={() => void openDetail(ticket)}
                        >
                          查看
                        </Button>
                        {Number(ticket.status) !== 1 ? (
                          <>
                            <span className="v2-action-sep" aria-hidden="true" />
                            <Button
                              type="link"
                              size="small"
                              danger
                              style={{ padding: 0, height: 'auto', fontSize: 13 }}
                              onClick={() => askClose(ticket)}
                            >
                              关闭
                            </Button>
                          </>
                        ) : null}
                      </span>
                    </div>
                  </div>
                )
              })
            ) : (
              <TableEmpty description="没有符合条件的工单，切换状态或回复状态筛选查看其他工单" />
            )}
            <div className="v2-mobile-pagination">
              <Pagination
                size="small"
                current={page}
                pageSize={pageSize}
                total={total}
                showSizeChanger
                showTotal={(value) => `共 ${value} 条`}
                pageSizeOptions={[10, 20, 50, 100, 150]}
                onChange={handlePageChange}
              />
            </div>
          </MobileCardList>
        ) : loading && !tickets.length ? (
          <TableSkeleton rows={5} />
        ) : (
        <Table<Ticket>
          size={tablePrefs.density === 'small' ? 'small' : 'middle'}
          rowKey="id"
          columns={tablePrefs.filterColumns(columns)}
          dataSource={sortedTickets}
          loading={loading}
          scroll={{ x: 972 }}
          onChange={(_, __, sorter) => {
            const current = Array.isArray(sorter) ? sorter[0] : sorter
            if (!current?.order) {
              setSortState(null)
              return
            }
            if (current.columnKey === 'created_at') {
              setSortState({ field: 'created_at', order: current.order })
            } else if (current.columnKey === 'updated_at') {
              setSortState({ field: 'updated_at', order: current.order })
            }
          }}
          locale={{
            emptyText: (
              <TableEmpty description="没有符合条件的工单，切换状态或回复状态筛选查看其他工单" />
            ),
          }}
          styles={{ pagination: { root: { margin: '12px 0', padding: '0 16px' } } }}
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

      <Drawer
        open={detailOpen}
        onClose={() => {
          activeIdRef.current = null
          detailSeq.current += 1
          setDetailOpen(false)
          setUserEditOpen(false)
          setActiveId(null)
          setDetail(null)
        }}
        size={drawerSize}
        // 桌面端保留焦点陷阱；移动端/触屏虚拟键盘与视口变化时避免焦点被强制拉回第一个按钮
        focusable={{ trap: isDesktop && !coarsePointer }}
        styles={{
          wrapper: viewportBox
            ? { top: viewportBox.top, height: viewportBox.height, bottom: 'auto' }
            : undefined,
          body: {
            padding: 0,
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            overflow: 'hidden',
          },
        }}
        title={
          detail ? (
            <Flex align="center" gap={8} wrap>
              <span>{detail.subject}</span>
              <StatusTag tone={levelInfo(detail.level).tone} dot={false}>
                级别：{levelInfo(detail.level).label}
              </StatusTag>
              <StatusTag tone={Number(detail.status) === 1 ? 'neutral' : 'success'}>
                {Number(detail.status) === 1 ? '已关闭' : '已开启'}
              </StatusTag>
              {Number(detail.status) !== 1 ? (
                <StatusTag tone={Number(detail.reply_status) === 1 ? 'info' : 'warning'}>
                  {Number(detail.reply_status) === 1 ? '已回复' : '待回复'}
                </StatusTag>
              ) : null}
            </Flex>
          ) : (
            '工单详情'
          )
        }
      >
        {detail ? (
          <>
            <div className="v2-ticket-meta">
              <span>工单 #{detail.id}</span>
              <span className="v2-ticket-meta-dot" aria-hidden="true">
                ·
              </span>
              <span>{formatDate(detail.created_at)}</span>
              {detailPoll.failing || detailPoll.lastUpdatedAt ? (
                <span
                  className={`v2-ticket-meta-updated${detailPoll.failing ? ' v2-text-danger' : ''}`}
                >
                  {detailPoll.failing
                    ? '自动刷新失败，稍后重试'
                    : `更新于 ${formatClock(detailPoll.lastUpdatedAt)}`}
                </span>
              ) : null}
            </div>
            <div className="v2-ticket-userbar">
              <div className="v2-ticket-user">
                <span className="v2-ticket-avatar" aria-hidden="true">
                  {(userInfo?.email || 'U').trim().charAt(0).toUpperCase()}
                </span>
                <div className="v2-ticket-user-meta">
                  <span className="v2-ticket-user-email" title={userInfo?.email}>
                    {userInfo?.email || `用户 #${detail.user_id}`}
                  </span>
                  <span className="v2-ticket-user-id">用户 ID {detail.user_id}</span>
                </div>
              </div>
              <div className="v2-ticket-user-actions">
                <Button
                  size="small"
                  icon={<UserOutlined />}
                  onClick={() => void openUserEdit(detail)}
                >
                  查看用户
                </Button>
                <Button
                  size="small"
                  icon={<AccountBookOutlined />}
                  onClick={() => openUserOrders(detail)}
                >
                  查看订单
                </Button>
                <Button
                  size="small"
                  icon={<LineChartOutlined />}
                  onClick={() => setTrafficOpen(true)}
                >
                  流量记录
                </Button>
              </div>
            </div>
          </>
        ) : null}

        <div className="v2-ticket-messages-wrap">
          <div
            ref={messagesRef}
            onScroll={handleMessagesScroll}
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              padding: 20,
              background: 'var(--v2-fill-hover)',
            }}
          >
          {detailLoading && !messages.length ? (
            <Skeleton active paragraph={{ rows: 6 }} />
          ) : messages.length ? (
            <Flex vertical gap={16}>
              {messages.map((item) => (
                <Flex
                  key={item.id}
                  vertical
                  className={`v2-ticket-msg${item.is_me ? ' is-me' : ''}`}
                >
                  <div className="v2-ticket-msg-meta">
                    {item.is_me ? '管理员回复' : `用户 #${item.user_id}`} · {formatDate(item.created_at)}
                  </div>
                  <div className="v2-ticket-bubble">
                    <TicketMessageContent content={item.message} />
                  </div>
                </Flex>
              ))}
            </Flex>
          ) : (
            <Typography.Text type="secondary" style={{ display: 'block', textAlign: 'center', paddingBlock: 48 }}>
              该工单还没有消息
            </Typography.Text>
          )}
          </div>
          {hasNewMessage ? (
            <button type="button" className="v2-ticket-newmsg" onClick={scrollToLatest}>
              <ArrowDownOutlined /> 有新消息
            </button>
          ) : null}
        </div>

        <div
          style={{
            flexShrink: 0,
            padding: 16,
            borderTop: '1px solid var(--v2-border)',
            background: 'var(--v2-bg-container)',
          }}
        >
          <Flex justify="space-between" style={{ marginBottom: 6 }}>
            <Typography.Text strong>回复内容</Typography.Text>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Ctrl / ⌘ + Enter 发送
            </Typography.Text>
          </Flex>
          <Input.TextArea
            className="v2-ticket-reply-input"
            rows={3}
            value={replyText}
            onChange={(event) => setReplyText(event.target.value)}
            placeholder="输入回复内容，发送后工单会标记为已回复"
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                event.preventDefault()
                void submitReply()
              }
            }}
          />
          <Flex justify="flex-end" align="center" style={{ marginTop: 10 }} gap={8}>
            <Button type="primary" icon={<SendOutlined />} loading={replying} disabled={!detail} onClick={() => void submitReply()}>
              发送回复
            </Button>
          </Flex>
        </div>
      </Drawer>

      <Suspense fallback={null}>
        <UserTrafficModal
          open={trafficOpen}
          user={detail ? { id: detail.user_id, email: userInfo?.email } : null}
          onClose={() => setTrafficOpen(false)}
        />

        <UserEditDrawer
          open={userEditOpen}
          user={userInfo}
          onClose={() => setUserEditOpen(false)}
          onSaved={detail ? () => refreshTicketUserInfo(detail) : undefined}
        />
      </Suspense>
    </div>
  )
}

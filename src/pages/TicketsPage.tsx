import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import {
  App as AntdApp,
  Badge,
  Button,
  Drawer,
  Flex,
  Grid,
  Input,
  Select,
  Skeleton,
  Radio,
  Table,
  Tag,
  Typography,
  type TableColumnsType,
} from 'antd'
import { MessageOutlined, ReloadOutlined, SearchOutlined, SendOutlined } from '@ant-design/icons'
import { closeTicket, fetchTicketDetail, fetchTickets, replyTicket } from '@/api/tickets'
import { fetchUserDetail } from '@/api/users'
import UserTrafficModal from '@/components/users/UserTrafficModal'
import TicketMessageContent from '@/components/tickets/TicketMessageContent'
import TableEmpty from '@/components/TableEmpty'
import { errorMessage } from '@/lib/http'
import { formatDate } from '@/lib/format'
import type { Ticket, TicketDetail, User } from '@/types/api'

const DETAIL_POLL_INTERVAL_MS = 10_000

const LEVEL_MAP: Record<number, { label: string; color: string }> = {
  0: { label: '低', color: 'default' },
  1: { label: '中', color: 'warning' },
  2: { label: '高', color: 'error' },
}

function levelInfo(level: number) {
  return LEVEL_MAP[Number(level)] || { label: `等级 ${level}`, color: 'default' }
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

export default function TicketsPage() {
  const navigate = useNavigate()
  const { message, modal } = AntdApp.useApp()
  const screens = Grid.useBreakpoint()
  const isDesktop = screens.md ?? window.innerWidth >= 768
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
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [detailOpen, setDetailOpen] = useState(false)
  const [activeId, setActiveId] = useState<number | null>(null)
  const [detail, setDetail] = useState<TicketDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [userInfo, setUserInfo] = useState<User | null>(null)
  const [replyText, setReplyText] = useState('')
  const [replying, setReplying] = useState(false)
  const [trafficOpen, setTrafficOpen] = useState(false)
  const [viewportBox, setViewportBox] = useState<{ height: number; top: number } | null>(null)
  const messagesRef = useRef<HTMLDivElement | null>(null)
  const shouldStickBottomRef = useRef(true)
  const lastScrolledTicketRef = useRef<number | null>(null)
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
    setActiveId(ticket.id)
    setDetailOpen(true)
    setDetail(null)
    setUserInfo(null)
    setReplyText('')
    void loadDetail(ticket.id)
    void fetchUserDetail(ticket.user_id)
      .then((info) => {
        if (activeIdRef.current === ticket.id) setUserInfo(info)
      })
      .catch(() => {
        if (activeIdRef.current === ticket.id) setUserInfo(null)
      })
  }

  // 打开详情时每 10 秒刷新一次
  useEffect(() => {
    if (!detailOpen || !activeId) return
    const timer = window.setInterval(() => {
      if (document.hidden || detailLoadingRef.current) return
      void loadDetail(activeId)
    }, DETAIL_POLL_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [detailOpen, activeId, loadDetail])

  // 新消息到达时，仅在首次打开、自己发送回复或用户本就停留在底部时跟随滚动
  const messageCount = detail?.message?.length ?? 0
  const lastMessageId = messageCount ? detail?.message?.[messageCount - 1]?.id : null
  useEffect(() => {
    const el = messagesRef.current
    if (!el) return
    if (activeId !== null && lastScrolledTicketRef.current !== activeId) {
      lastScrolledTicketRef.current = activeId
      shouldStickBottomRef.current = true
      el.scrollTop = el.scrollHeight
      return
    }
    if (shouldStickBottomRef.current) {
      el.scrollTop = el.scrollHeight
    }
  }, [activeId, messageCount, lastMessageId])

  const handleMessagesScroll = () => {
    const el = messagesRef.current
    if (!el) return
    shouldStickBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 80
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
        await closeTicket(ticket.id)
        message.success('工单已关闭')
        if (activeId === ticket.id) await loadDetail(ticket.id)
        await load()
      },
    })
  }

  const columns: TableColumnsType<Ticket> = [
    {
      title: '#',
      dataIndex: 'id',
      width: 70,
      render: (value: number) => <Typography.Text type="secondary">{value}</Typography.Text>,
    },
    {
      title: '主题',
      dataIndex: 'subject',
      render: (value: string) => <Typography.Text strong>{value}</Typography.Text>,
    },
    {
      title: '级别',
      dataIndex: 'level',
      width: 80,
      render: (value: number) => {
        const info = levelInfo(value)
        return <Tag color={info.color}>{info.label}</Tag>
      },
    },
    {
      title: '工单状态',
      dataIndex: 'reply_status',
      key: 'reply_status',
      width: 110,
      render: (value: number, ticket: Ticket) => {
        // 已关闭工单只展示关闭状态，不再展示待回复/已回复
        if (Number(ticket.status) === 1) return <Badge status="success" text="已关闭" />
        return Number(value) === 1 ? (
          <Badge status="processing" text="已回复" />
        ) : (
          <Badge status="error" text="待回复" />
        )
      },
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      width: 160,
      render: (value: number) => (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {formatDate(value)}
        </Typography.Text>
      ),
    },
    {
      title: '最后回复',
      dataIndex: 'updated_at',
      width: 160,
      render: (value: number) => (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {formatDate(value)}
        </Typography.Text>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 150,
      align: 'right',
      fixed: 'right',
      render: (_, ticket) => (
        <Flex gap={4} justify="flex-end">
          <Button size="small" icon={<MessageOutlined />} onClick={() => void openDetail(ticket)}>
            查看
          </Button>
          {Number(ticket.status) !== 1 ? (
            <Button size="small" danger onClick={() => askClose(ticket)}>
              关闭
            </Button>
          ) : null}
        </Flex>
      ),
    },
  ]

  const messages = detail?.message || []

  return (
    <div>
      {error ? <div className="v2-alert v2-alert-danger">{error}</div> : null}

      <div className="v2-block">
        <div className="v2-block-toolbar">
          <Radio.Group
            value={Number(statusTab)}
            onChange={(event) => changeStatus(String(event.target.value))}
          >
            <Radio.Button value={0}>已开启</Radio.Button>
            <Radio.Button value={1}>已关闭</Radio.Button>
          </Radio.Group>
          <div className="v2-block-toolbar-right">
            {Number(statusTab) !== 1 ? (
              <Select
                value={replyFilter}
                aria-label="回复状态筛选"
                onChange={changeReplyFilter}
                style={{ width: 140 }}
                options={[
                  { label: '全部回复状态', value: 'all' },
                  { label: '待回复', value: '0' },
                  { label: '已回复', value: '1' },
                ]}
              />
            ) : null}
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="输入邮箱搜索"
              aria-label="搜索用户邮箱"
              value={emailSearch}
              onChange={(event) => onEmailChange(event.target.value)}
              style={{ width: 200 }}
            />
            <Button icon={<ReloadOutlined spin={loading} />} disabled={loading} onClick={() => void load()}>
              刷新
            </Button>
          </div>
        </div>
        <Table<Ticket>
          rowKey="id"
          columns={columns}
          dataSource={tickets}
          loading={loading}
          scroll={{ x: 1000 }}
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
            onChange: (nextPage, nextSize) => {
              const targetPage = nextSize !== pageSize ? 1 : nextPage
              setPage(targetPage)
              setPageSize(nextSize)
              patchQuery({ page: targetPage === 1 ? null : targetPage, page_size: nextSize === 10 ? null : nextSize })
              void load({ nextPage: targetPage, nextPageSize: nextSize })
            },
          }}
        />
      </div>

      <Drawer
        open={detailOpen}
        onClose={() => {
          activeIdRef.current = null
          detailSeq.current += 1
          setDetailOpen(false)
          setActiveId(null)
          setDetail(null)
        }}
        size={isDesktop ? '35%' : '100%'}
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
              <Tag color={levelInfo(detail.level).color}>级别：{levelInfo(detail.level).label}</Tag>
              <Tag color={Number(detail.status) === 1 ? 'default' : 'success'}>
                {Number(detail.status) === 1 ? '已关闭' : '已开启'}
              </Tag>
              {Number(detail.status) !== 1 ? (
                <Tag color={Number(detail.reply_status) === 1 ? 'blue' : 'warning'}>
                  {Number(detail.reply_status) === 1 ? '已回复' : '待回复'}
                </Tag>
              ) : null}
            </Flex>
          ) : (
            '工单详情'
          )
        }
      >
        {detail ? (
          <Flex
            justify="space-between"
            align="center"
            wrap
            gap={8}
            style={{
              flexShrink: 0,
              padding: '8px 20px',
              borderBottom: '1px solid var(--v2-border)',
              fontSize: 12,
            }}
          >
            <Typography.Text type="secondary">
              工单 #{detail.id} · {userInfo?.email || `用户 #${detail.user_id}`} ·{' '}
              {formatDate(detail.created_at)}
            </Typography.Text>
            <Flex gap={12}>
              <Button
                type="link"
                size="small"
                style={{ padding: 0 }}
                onClick={() => {
                  if (userInfo?.email) {
                    navigate(`/users?q=${encodeURIComponent(userInfo.email)}`)
                  } else {
                    navigate(`/users?user_id=${detail.user_id}`)
                  }
                }}
              >
                用户管理
              </Button>
              <Button
                type="link"
                size="small"
                style={{ padding: 0 }}
                onClick={() => setTrafficOpen(true)}
              >
                TA 的流量记录
              </Button>
            </Flex>
          </Flex>
        ) : null}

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
                <Flex key={item.id} justify={item.is_me ? 'flex-end' : 'flex-start'}>
                  <div style={{ maxWidth: '85%' }}>
                    <Typography.Text
                      type="secondary"
                      style={{ fontSize: 12, display: 'block', textAlign: item.is_me ? 'right' : 'left', marginBottom: 4 }}
                    >
                      {item.is_me ? '管理员回复' : `用户 #${item.user_id}`} · {formatDate(item.created_at)}
                    </Typography.Text>
                    <div
                      style={{
                        padding: '10px 14px',
                        borderRadius: 14,
                        fontSize: 14,
                        lineHeight: 1.6,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                        background: item.is_me ? 'var(--v2-primary)' : 'var(--v2-bg-container)',
                        color: item.is_me ? 'var(--v2-primary-contrast)' : 'var(--v2-text)',
                        border: item.is_me
                          ? '1px solid var(--v2-primary)'
                          : '1px solid var(--v2-border-strong)',
                      }}
                    >
                      <TicketMessageContent content={item.message} />
                    </div>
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
          <Flex justify="space-between" align="center" style={{ marginTop: 10 }} gap={8}>
            {detail && Number(detail.status) !== 1 ? (
              <Button danger onClick={() => askClose(detail)}>
                关闭工单
              </Button>
            ) : (
              <span />
            )}
            <Button type="primary" icon={<SendOutlined />} loading={replying} disabled={!detail} onClick={() => void submitReply()}>
              发送回复
            </Button>
          </Flex>
        </div>
      </Drawer>

      <UserTrafficModal
        open={trafficOpen}
        user={detail ? { id: detail.user_id, email: userInfo?.email } : null}
        onClose={() => setTrafficOpen(false)}
      />
    </div>
  )
}

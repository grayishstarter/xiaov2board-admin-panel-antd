import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import {
  App as AntdApp,
  Button,
  Col,
  DatePicker,
  Dropdown,
  Flex,
  Form,
  Grid,
  Input,
  InputNumber,
  Modal,
  Pagination,
  Row,
  Select,
  Skeleton,
  Space,
  Table,
  Tooltip,
  Typography,
  type MenuProps,
  type TableColumnsType,
} from 'antd'
import {
  AccountBookOutlined,
  CheckOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  ExportOutlined,
  LineChartOutlined,
  MailOutlined,
  PlusOutlined,
  ReloadOutlined,
  UserSwitchOutlined,
  UserAddOutlined,
  UsergroupAddOutlined,
} from '@ant-design/icons'
import type { Dayjs } from 'dayjs'
import {
  banUsersByFilter,
  deleteUser,
  deleteUsersByFilter,
  dumpUsersCsv,
  fetchUserDetail,
  fetchUserStats,
  fetchUsers,
  generateUsers,
  resetUserSecret,
  sendUserMail,
  type GeneratePayload,
} from '@/api/users'
import { fetchPlans } from '@/api/plans'
import { fetchGroups } from '@/api/nodes'
import { assignOrder } from '@/api/orders'
import { errorMessage, saveBlob } from '@/lib/http'
import { copyText } from '@/lib/clipboard'
import FilterDrawer, { type FilterKey } from '@/components/FilterDrawer'
import RefreshButton from '@/components/RefreshButton'
import RowActions from '@/components/RowActions'
import StatusTag from '@/components/StatusTag'
import TableEmpty from '@/components/TableEmpty'
import TableSkeleton from '@/components/TableSkeleton'
import { useCopyFeedback } from '@/hooks/useCopyFeedback'
import { PERIOD_OPTIONS } from '@/lib/constants'
import { formatBytes, formatDate, formatMoney } from '@/lib/format'
import type { FilterRule, Plan, ServerGroup, User, UserStatRecord } from '@/types/api'
import TableSettings from '@/components/TableSettings'
import { useTablePrefs, type TableColumnOption } from '@/hooks/useTablePrefs'


interface UserCreateForm {
  email_prefix?: string
  email_suffix?: string
  password?: string
  plan_id?: string
  expired_at?: Dayjs | null
  batch_count?: number
}

const UserEditDrawer = lazy(() => import('@/components/users/UserEditDrawer'))

const SORT_OPTIONS = [
  { label: '最新注册', value: 'created_at:DESC' },
  { label: '最早注册', value: 'created_at:ASC' },
  { label: '余额从高到低', value: 'balance:DESC' },
  { label: '余额从低到高', value: 'balance:ASC' },
  { label: '到期时间近到远', value: 'expired_at:ASC' },
  { label: '总流量从高到低', value: 'transfer_enable:DESC' },
]

function parseUsersFilters(params: URLSearchParams): FilterRule[] {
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
      // 非法 filters 参数时回退到旧链接参数
    }
  }
  const list: FilterRule[] = []
  const q = params.get('q') || params.get('search')
  const invite = params.get('invite_user_id') || params.get('inviteUserId')
  const uid = params.get('user_id')
  if (q?.trim()) list.push({ key: 'email', condition: '模糊', value: q.trim() })
  if (invite?.trim()) list.push({ key: 'invite_user_id', condition: '=', value: invite.trim() })
  if (uid?.trim()) list.push({ key: 'id', condition: '=', value: uid.trim() })
  return list
}

const USERS_COLUMN_OPTIONS: TableColumnOption[] = [
  { key: 'id', label: 'ID' },
  { key: 'email', label: '邮箱' },
  { key: 'status', label: '状态' },
  { key: 'plan', label: '订阅 / 权限组' },
  { key: 'total_used', label: '已用流量' },
  { key: 'transfer_enable', label: '总流量' },
  { key: 'device', label: '设备数' },
  { key: 'balance', label: '余额' },
  { key: 'expired_at', label: '到期时间' },
  { key: 'created_at', label: '注册时间' },
]

export default function UsersPage() {
  const tablePrefs = useTablePrefs('users', USERS_COLUMN_OPTIONS)
  const screens = Grid.useBreakpoint()
  const isMobile = !(screens.md ?? window.innerWidth >= 768)
  const navigate = useNavigate()
  const { message, modal } = AntdApp.useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const [createForm] = Form.useForm<UserCreateForm>()

  const initialParams = useRef<URLSearchParams | null>(null)
  if (!initialParams.current) initialParams.current = new URLSearchParams(searchParams)
  const initial = initialParams.current
  const initialSortRaw = initial.get('sort')
  const initialSort = SORT_OPTIONS.some((item) => item.value === initialSortRaw)
    ? (initialSortRaw as string)
    : 'created_at:DESC'
  const initialPageSizeRaw = Number(initial.get('page_size'))
  let storedUserPageSize = 0
  try {
    storedUserPageSize = Number(localStorage.getItem('user_manage_page_size'))
  } catch {
    storedUserPageSize = 0
  }
  const initialPageSizeValue = [10, 20, 50, 100, 150].includes(initialPageSizeRaw)
    ? initialPageSizeRaw
    : [10, 20, 50, 100, 150].includes(storedUserPageSize)
      ? storedUserPageSize
      : 10
  const initialPageValue = Math.max(1, Number(initial.get('page')) || 1)

  const [items, setItems] = useState<User[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [plans, setPlans] = useState<Plan[]>([])
  const [groups, setGroups] = useState<ServerGroup[]>([])

  const [page, setPage] = useState(initialPageValue)
  const [pageSize, setPageSize] = useState(initialPageSizeValue)
  const [sortValue] = useState(initialSort)
  const [appliedFilters, setAppliedFilters] = useState<FilterRule[]>(() => parseUsersFilters(initial))

  const requestSeq = useRef(0)

  const load = useCallback(
    async (options?: { keepPage?: boolean; filters?: FilterRule[]; nextPage?: number; nextPageSize?: number }) => {
      const seq = ++requestSeq.current
      const targetPage = options?.nextPage ?? (options?.keepPage ? page : 1)
      const targetSize = options?.nextPageSize ?? pageSize
      const filtersToUse = options?.filters ?? appliedFilters
      const [sort, sortType] = sortValue.split(':')
      setLoading(true)
      setError('')
      try {
        const result = await fetchUsers({
          current: targetPage,
          pageSize: targetSize,
          sort,
          sort_type: sortType as 'ASC' | 'DESC',
          filter: filtersToUse,
        })
        if (seq !== requestSeq.current) return
        const maxPage = Math.max(1, Math.ceil(result.total / targetSize))
        if (targetPage > maxPage) {
          setPage(maxPage)
          await load({ keepPage: true, filters: filtersToUse, nextPage: maxPage, nextPageSize: targetSize })
          return
        }
        setItems(result.data)
        setTotal(result.total)
        setPage(targetPage)
        setPageSize(targetSize)
      } catch (err) {
        if (seq !== requestSeq.current) return
        setError(errorMessage(err) || '用户列表加载失败')
        setItems([])
        setTotal(0)
      } finally {
        if (seq === requestSeq.current) setLoading(false)
      }
    },
    [appliedFilters, page, pageSize, sortValue],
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
      { key: 'email', title: '邮箱', condition: ['模糊'] },
      { key: 'id', title: '用户ID', condition: ['=', '>=', '>', '<', '<='] },
      {
        key: 'plan_id',
        title: '订阅',
        condition: ['='],
        type: 'select',
        options: [
          { label: '无订阅', value: 'null' },
          ...plans.map((plan) => ({ label: plan.name, value: plan.id })),
        ],
      },
      {
        key: 'group_id',
        title: '权限组',
        condition: ['='],
        type: 'select',
        options: groups.map((group) => ({ label: group.name, value: group.id })),
      },
      { key: 'transfer_enable', title: '流量', condition: ['>=', '>', '<', '<='] },
      { key: 'd', title: '下行', condition: ['>=', '>', '<', '<='] },
      { key: 'expired_at', title: '到期时间', condition: ['>=', '>', '<', '<='], type: 'date' },
      { key: 'uuid', title: 'UUID', condition: ['='] },
      { key: 'token', title: 'TOKEN', condition: ['='] },
      {
        key: 'banned',
        title: '账号状态',
        condition: ['='],
        type: 'select',
        options: [
          { label: '正常', value: 0 },
          { label: '封禁', value: 1 },
        ],
      },
      { key: 'invite_by_email', title: '邀请人邮箱', condition: ['模糊'] },
      { key: 'invite_user_id', title: '邀请人ID', condition: ['='] },
      { key: 'remarks', title: '备注', condition: ['模糊'] },
      {
        key: 'is_admin',
        title: '管理员',
        condition: ['='],
        type: 'select',
        options: [
          { label: '是', value: 1 },
          { label: '否', value: 0 },
        ],
      },
    ],
    [plans, groups],
  )

  const applyFilters = useCallback(
    (next: FilterRule[]) => {
      setAppliedFilters(next)
      setPage(1)
      patchQuery({
        filters: next.length ? JSON.stringify(next) : null,
        q: null,
        search: null,
        inviteUserId: null,
        invite_user_id: null,
        user_id: null,
        page: null,
      })
      void load({ filters: next, nextPage: 1 })
    },
    [load, patchQuery],
  )

  const refresh = () => {
    setAppliedFilters([])
    setPage(1)
    patchQuery({
      filters: null,
      q: null,
      search: null,
      inviteUserId: null,
      invite_user_id: null,
      user_id: null,
      page: null,
    })
    void load({ filters: [], nextPage: 1 })
  }

  useEffect(() => {
    void fetchPlans().then(setPlans).catch(() => setPlans([]))
    void fetchGroups().then(setGroups).catch(() => setGroups([]))
    void load()
    return () => {
      requestSeq.current += 1
    }
    // 初始加载读取 URL 参数
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 外部跳转（如从订单详情跳 ?q= / ?inviteUserId=）时转换为过滤器
  const qParam = searchParams.get('q') || searchParams.get('search') || ''
  const inviteParam = searchParams.get('invite_user_id') || searchParams.get('inviteUserId') || ''
  useEffect(() => {
    if (!qParam && !inviteParam) return
    const next = appliedFilters.filter(
      (item) =>
        !((item.key === 'email' && item.condition === '模糊') || item.key === 'invite_user_id'),
    )
    if (qParam) next.push({ key: 'email', condition: '模糊', value: qParam })
    if (inviteParam) next.push({ key: 'invite_user_id', condition: '=', value: inviteParam })
    if (JSON.stringify(next) === JSON.stringify(appliedFilters)) return
    setAppliedFilters(next)
    setPage(1)
    void load({ filters: next, nextPage: 1 })
    // 仅在外部 query 参数变化时重新应用
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qParam, inviteParam])

  const planMap = useMemo(() => new Map(plans.map((plan) => [plan.id, plan.name])), [plans])
  const groupMap = useMemo(() => new Map(groups.map((group) => [group.id, group.name])), [groups])

  // ================= 新建 / 编辑 =================
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editUser, setEditUser] = useState<User | null>(null)
  const [saving, setSaving] = useState(false)
  const { copiedKey, markCopied } = useCopyFeedback<number>()

  const openCreate = () => {
    createForm.resetFields()
    createForm.setFieldsValue({
      email_prefix: '',
      email_suffix: '',
      password: '',
      plan_id: 'none',
      expired_at: null,
      batch_count: 1,
    })
    setCreateOpen(true)
  }

  const openEdit = (user: User) => {
    setEditUser(user)
    setEditOpen(true)
  }

  const submitCreate = async (values: UserCreateForm) => {
    setSaving(true)
    try {
      const batchCount = Number(values.batch_count || 1)
      const payload: GeneratePayload = {
        email_prefix: batchCount > 1 ? undefined : String(values.email_prefix || '').trim(),
        email_suffix: String(values.email_suffix || '').trim(),
        password: values.password || undefined,
        plan_id: values.plan_id && values.plan_id !== 'none' ? Number(values.plan_id) : null,
        expired_at: values.expired_at ? values.expired_at.unix() : null,
        generate_count: batchCount > 1 ? batchCount : undefined,
      }
      const result = await generateUsers(payload)
      if (result.kind === 'csv' && typeof result.data === 'string') {
        saveBlob(new Blob(['﻿' + result.data], { type: 'text/csv;charset=utf-8' }), `users-${Date.now()}.csv`)
        message.success(`已生成 ${batchCount} 个用户，CSV 已开始下载`)
      } else {
        message.success('用户已创建')
      }
      setCreateOpen(false)
      await load({ keepPage: true })
    } catch (err) {
      message.error(errorMessage(err) || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  // ================= 单用户操作 =================
  const confirmAction = (title: string, content: string, onOk: () => Promise<void>) => {
    modal.confirm({
      title,
      content,
      okText: '确认',
      cancelText: '取消',
      onOk: async () => {
        try {
          await onOk()
        } catch (err) {
          message.error(errorMessage(err) || '操作失败')
        }
      },
    })
  }

  const handleResetSecret = (user: User) => {
    confirmAction('重置安全信息', `确定要重置${user.email}的安全信息吗？`, async () => {
      await resetUserSecret(user.id)
      message.success('订阅已重置')
      await load({ keepPage: true })
    })
  }

  const handleRemove = (user: User) => {
    confirmAction('删除该用户？', `将删除 ${user.email} 及其订单、工单、邀请码，操作不可撤销。`, async () => {
      await deleteUser(user.id)
      message.success('用户已删除')
      await load({ keepPage: true })
    })
  }

  // ================= 批量操作 =================
  const exportCsv = async () => {
    try {
      const blob = await dumpUsersCsv({ filter: appliedFilters })
      saveBlob(blob, `users-${new Date().toISOString().slice(0, 10)}.csv`)
      message.success('CSV 已开始下载')
    } catch (err) {
      message.error(errorMessage(err) || '导出失败')
    }
  }

  const bulkBan = () => {
    if (!appliedFilters.length) return
    confirmAction('按当前筛选封禁用户？', `将封禁当前筛选条件下的 ${total} 位用户，并清除其登录会话。`, async () => {
      await banUsersByFilter(appliedFilters)
      message.success('批量封禁完成')
      await load({ keepPage: true })
    })
  }

  const bulkDelete = () => {
    if (!appliedFilters.length) return
    confirmAction('按当前筛选删除用户？', `将删除当前筛选条件下的 ${total} 位用户及其订单、工单、邀请码。此操作不可撤销。`, async () => {
      await deleteUsersByFilter(appliedFilters)
      message.success('批量删除完成')
      await load()
    })
  }

  // ================= 邮件 =================
  const [mailOpen, setMailOpen] = useState(false)
  const [mailSending, setMailSending] = useState(false)
  const [mailForm] = Form.useForm<{ subject: string; content: string }>()

  const openMail = () => {
    mailForm.resetFields()
    setMailOpen(true)
  }

  const submitMail = async () => {
    try {
      const values = await mailForm.validateFields()
      setMailSending(true)
      await sendUserMail({
        subject: values.subject.trim(),
        content: values.content.trim(),
        filter: appliedFilters,
      })
      message.success(`邮件已加入队列，将发送给 ${total} 位用户`)
      setMailOpen(false)
    } catch (err) {
      if ((err as { errorFields?: unknown }).errorFields) return
      message.error(errorMessage(err) || '发送失败')
    } finally {
      setMailSending(false)
    }
  }

  // ================= 流量记录 =================
  const [trafficOpen, setTrafficOpen] = useState(false)
  const [trafficUser, setTrafficUser] = useState<User | null>(null)
  const [trafficRecords, setTrafficRecords] = useState<UserStatRecord[]>([])
  const [trafficTotal, setTrafficTotal] = useState(0)
  const [trafficPage, setTrafficPage] = useState(1)
  const [trafficPageSize, setTrafficPageSize] = useState(10)
  const [trafficLoading, setTrafficLoading] = useState(false)

  const loadTraffic = async (uid: number, current: number, size: number) => {
    setTrafficLoading(true)
    try {
      const result = await fetchUserStats({ user_id: uid, current, pageSize: size })
      setTrafficRecords(result.data)
      setTrafficTotal(result.total)
    } catch (err) {
      message.error(errorMessage(err) || '流量记录加载失败')
      setTrafficRecords([])
      setTrafficTotal(0)
    } finally {
      setTrafficLoading(false)
    }
  }

  const openTraffic = (user: User) => {
    setTrafficUser(user)
    setTrafficPage(1)
    setTrafficPageSize(10)
    setTrafficRecords([])
    setTrafficTotal(0)
    setTrafficOpen(true)
    void loadTraffic(user.id, 1, 10)
  }

  // ================= 分配订单 =================
  const [assignOpen, setAssignOpen] = useState(false)
  const [assignLoading, setAssignLoading] = useState(false)
  const [assignForm] = Form.useForm<{ email: string; plan_id: number; period: string; total_amount: number }>()

  const openAssign = (user: User) => {
    assignForm.setFieldsValue({
      email: user.email,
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
      await load({ keepPage: true })
    } catch (err) {
      if ((err as { errorFields?: unknown }).errorFields) return
      message.error(errorMessage(err) || '分配失败')
    } finally {
      setAssignLoading(false)
    }
  }

  // ================= 表格列 =================
  const actionItems: MenuProps['items'] = [
    { key: 'edit', icon: <EditOutlined />, label: '编辑' },
    { key: 'assign', icon: <PlusOutlined />, label: '分配订单' },
    { key: 'copySubscribe', icon: <CopyOutlined />, label: '复制订阅URL' },
    { key: 'reset', icon: <ReloadOutlined />, label: '重置UUID及订阅URL' },
    { key: 'orders', icon: <AccountBookOutlined />, label: '查看订单' },
    { key: 'invites', icon: <UsergroupAddOutlined />, label: '邀请记录' },
    { key: 'traffic', icon: <LineChartOutlined />, label: '流量记录' },
    { type: 'divider' },
    { key: 'remove', icon: <DeleteOutlined />, label: '删除用户', danger: true },
  ]

  const handleCopySubscribe = async (user: User) => {
    let subscribeUrl = user.subscribe_url
    if (!subscribeUrl) {
      try {
        const full = await fetchUserDetail(user.id)
        subscribeUrl = full.subscribe_url
      } catch (err) {
        message.error(errorMessage(err) || '订阅地址获取失败')
        return
      }
    }
    if (!subscribeUrl) {
      message.warning('该用户暂无订阅地址')
      return
    }
    try {
      await copyText(subscribeUrl)
      markCopied(user.id)
      message.success('订阅URL已复制')
    } catch {
      message.error('复制失败，请手动选择文本')
    }
  }

  const handleAction = (user: User, key: string) => {
    switch (key) {
      case 'edit':
        openEdit(user)
        break
      case 'assign':
        openAssign(user)
        break
      case 'copySubscribe':
        void handleCopySubscribe(user)
        break
      case 'reset':
        handleResetSecret(user)
        break
      case 'orders':
        navigate(`/orders?userId=${user.id}`)
        break
      case 'invites':
        navigate(`/users?inviteUserId=${user.id}`)
        break
      case 'traffic':
        openTraffic(user)
        break
      case 'remove':
        handleRemove(user)
        break
    }
  }

  const columns: TableColumnsType<User> = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 68,
    },
    {
      title: '邮箱',
      key: 'email',
      width: 212,
      render: (_, user) => {
        const lastOnline = Number(user.t || 0)
        const online = lastOnline > 0 && Date.now() / 1000 - 600 <= lastOnline
        const hasRole = Number(user.is_admin) === 1 || Number(user.is_staff) === 1
        return (
          <Flex align="center" gap={6} style={{ minWidth: 0 }}>
            <Tooltip
              title={lastOnline ? `最后在线 ${formatDate(lastOnline)}` : '从未在线'}
            >
              <span className={`v2-presence${online ? ' is-online' : ''}`} aria-hidden="true" />
            </Tooltip>
            <Typography.Text
              title={user.email}
              ellipsis
              style={{ maxWidth: hasRole ? 108 : 160, fontWeight: 500 }}
            >
              {user.email}
            </Typography.Text>
            {Number(user.is_admin) === 1 ? (
              <StatusTag tone="info" dot={false} plain>
                管理员
              </StatusTag>
            ) : null}
            {Number(user.is_staff) === 1 ? (
              <StatusTag tone="neutral" dot={false} plain>
                员工
              </StatusTag>
            ) : null}
          </Flex>
        )
      },
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (_, user) =>
        Number(user.banned) === 1 ? (
          <StatusTag tone="danger">已封禁</StatusTag>
        ) : (
          <StatusTag tone="success">正常</StatusTag>
        ),
    },
    {
      title: '订阅',
      key: 'plan',
      width: 120,
      render: (_, user) => (
        <>
          <Typography.Text ellipsis style={{ maxWidth: 110 }}>
            {user.plan_id ? planMap.get(user.plan_id) || `#${user.plan_id}` : '无套餐'}
          </Typography.Text>
          <span className="v2-cell-sub">
            {user.group_id ? groupMap.get(Number(user.group_id)) || `#${user.group_id}` : '—'}
          </span>
        </>
      ),
    },
    {
      title: '已用(G)',
      key: 'total_used',
      width: 86,
      render: (_, user) => {
        const rawUsed =
          user.total_used !== undefined && user.total_used !== null
            ? Number(user.total_used)
            : Number(user.u || 0) + Number(user.d || 0)
        const usedGb = (rawUsed / 1073741824).toFixed(2)
        const transferBytes = Number(user.transfer_enable || 0)
        const over = Number(usedGb) > transferBytes / 1073741824
        return <span className={`v2-num-cell${over ? ' v2-text-danger' : ''}`}>{usedGb}</span>
      },
    },
    {
      title: '流量(G)',
      key: 'transfer_enable',
      width: 84,
      render: (_, user) => (
        <span className="v2-num-cell">
          {(Number(user.transfer_enable || 0) / 1073741824).toFixed(2)}
        </span>
      ),
    },
    {
      title: '设备数',
      key: 'device',
      width: 76,
      render: (_, user) => {
        const deviceText = (
          <span className="v2-num-cell" style={{ color: 'var(--v2-text-secondary)', fontSize: 12 }}>
            {user.alive_ip ?? 0} / {user.device_limit ?? '∞'}
          </span>
        )
        const ips = user.ips ? String(user.ips).trim() : ''
        return ips ? (
          <Tooltip
            placement="top"
            title={<span style={{ whiteSpace: 'pre-line', wordBreak: 'break-all' }}>{ips}</span>}
          >
            {deviceText}
          </Tooltip>
        ) : (
          deviceText
        )
      },
    },
    {
      title: '余额',
      key: 'balance',
      width: 104,
      render: (_, user) => (
        <div>
          <span className="v2-num-cell">{formatMoney(user.balance)}</span>
          <span className="v2-cell-sub">佣金 {formatMoney(user.commission_balance)}</span>
        </div>
      ),
    },
    {
      title: '到期时间',
      key: 'expired_at',
      width: 126,
      render: (_, user) => {
        const expiredAt = user.expired_at
        const isExpired = expiredAt !== null && Number(expiredAt) < Date.now() / 1000
        if (expiredAt === null) {
          return <span className="v2-cell-sub" style={{ marginTop: 0 }}>长期有效</span>
        }
        if (!expiredAt) return <span className="v2-cell-sub" style={{ marginTop: 0 }}>—</span>
        return (
          <Tooltip title={formatDate(expiredAt)}>
            <span className={`v2-num-cell${isExpired ? ' v2-text-danger' : ''}`}>
              {formatDate(expiredAt, false)}
            </span>
          </Tooltip>
        )
      },
    },
    {
      title: '注册时间',
      key: 'created_at',
      width: 108,
      render: (_, user) => (
        <span className="v2-num-cell" style={{ color: 'var(--v2-text-tertiary)', fontSize: 12 }}>
          {formatDate(user.created_at, false)}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 68,
      fixed: 'right',
      align: 'right',
      render: (_, user) => (
        <span className="v2-row-actions">
          {copiedKey === user.id ? (
            <Tooltip title="订阅地址已复制">
              <CheckOutlined style={{ color: 'var(--v2-primary)', fontSize: 12 }} />
            </Tooltip>
          ) : null}
          <RowActions
            items={actionItems}
            onAction={(key) => handleAction(user, key)}
            label={`${user.email} 更多操作`}
          />
        </span>
      ),
    },
  ]

  const handlePageChange = (nextPage: number, nextSize: number) => {
    const targetPage = nextSize !== pageSize ? 1 : nextPage
    setPage(targetPage)
    setPageSize(nextSize)
    if (nextSize !== pageSize) {
      try {
        localStorage.setItem('user_manage_page_size', String(nextSize))
      } catch {
        // 忽略存储异常
      }
    }
    patchQuery({ page: targetPage === 1 ? null : targetPage, page_size: nextSize === 10 ? null : nextSize })
    void load({
      keepPage: true,
      nextPage: targetPage,
      nextPageSize: nextSize,
    })
  }

  const bulkMenu: MenuProps['items'] = [
    { key: 'export', icon: <ExportOutlined />, label: '导出CSV' },
    { key: 'mail', icon: <MailOutlined />, label: '发送邮件' },
    { type: 'divider' },
    { key: 'ban', icon: <UserSwitchOutlined />, label: '批量封禁', disabled: appliedFilters.length === 0 },
    { key: 'delete', icon: <DeleteOutlined />, label: '批量删除', danger: true, disabled: appliedFilters.length === 0 },
  ]

  return (
    <div>
      {error ? <div className="v2-alert v2-alert-danger">{error}</div> : null}

      <div className="v2-block">
        <div className="v2-block-toolbar">
          <FilterDrawer value={appliedFilters} keys={filterKeys} onOk={applyFilters} />
          <Dropdown
            menu={{
              items: bulkMenu,
              onClick: ({ key }) => {
                if (key === 'mail') openMail()
                if (key === 'export') void exportCsv()
                if (key === 'ban') bulkBan()
                if (key === 'delete') bulkDelete()
              },
            }}
          >
            <Button>
              操作 <DownOutlined />
            </Button>
          </Dropdown>
          <Button type="primary" icon={<UserAddOutlined />} onClick={openCreate}>
            新建用户
          </Button>
          <div className="v2-block-toolbar-right">
            {isMobile ? null : (
              <TableSettings
                columns={USERS_COLUMN_OPTIONS}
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

        {isMobile ? (
          <div className="v2-mobile-list">
            {loading && !items.length ? (
              <Skeleton active paragraph={{ rows: 6 }} />
            ) : items.length ? (
              items.map((user) => {
                const lastOnline = Number(user.t || 0)
                const online = lastOnline > 0 && Date.now() / 1000 - 600 <= lastOnline
                const rawUsed =
                  user.total_used !== undefined && user.total_used !== null
                    ? Number(user.total_used)
                    : Number(user.u || 0) + Number(user.d || 0)
                const usedGb = (rawUsed / 1073741824).toFixed(2)
                const transferBytes = Number(user.transfer_enable || 0)
                const over = Number(usedGb) > transferBytes / 1073741824
                const expiredAt = user.expired_at
                const isExpired = expiredAt !== null && Number(expiredAt) < Date.now() / 1000
                return (
                  <div key={user.id} className="v2-mobile-card">
                    <div className="v2-mobile-card-head">
                      <span className={`v2-presence${online ? ' is-online' : ''}`} aria-hidden="true" />
                      <span className="v2-mobile-card-title" title={user.email}>
                        {user.email}
                      </span>
                      {Number(user.is_admin) === 1 ? (
                        <StatusTag tone="info" dot={false} plain>管理员</StatusTag>
                      ) : null}
                      {Number(user.is_staff) === 1 ? (
                        <StatusTag tone="neutral" dot={false} plain>员工</StatusTag>
                      ) : null}
                      <StatusTag tone={Number(user.banned) === 1 ? 'danger' : 'success'}>
                        {Number(user.banned) === 1 ? '已封禁' : '正常'}
                      </StatusTag>
                    </div>
                    <div className="v2-mobile-card-meta">
                      <span>ID {user.id}</span>
                      <span>{user.plan_id ? planMap.get(user.plan_id) || `#${user.plan_id}` : '无套餐'}</span>
                      <span>
                        {user.group_id
                          ? groupMap.get(Number(user.group_id)) || `#${user.group_id}`
                          : '未分组'}
                      </span>
                    </div>
                    <div className="v2-mobile-card-grid">
                      <div>
                        <span>已用 / 流量</span>
                        <strong className={over ? 'v2-text-danger' : undefined}>
                          {usedGb} / {(transferBytes / 1073741824).toFixed(2)} GB
                        </strong>
                      </div>
                      <div>
                        <span>余额</span>
                        <strong>{formatMoney(user.balance)}</strong>
                      </div>
                      <div>
                        <span>到期时间</span>
                        <strong className={isExpired ? 'v2-text-danger' : undefined}>
                          {expiredAt === null
                            ? '长期有效'
                            : expiredAt
                              ? formatDate(expiredAt, false)
                              : '—'}
                        </strong>
                      </div>
                      <div>
                        <span>注册时间</span>
                        <strong>{formatDate(user.created_at, false)}</strong>
                      </div>
                    </div>
                    <div className="v2-mobile-card-foot">
                      <span className="v2-mobile-card-sub">
                        佣金 {formatMoney(user.commission_balance)}
                      </span>
                      <span className="v2-row-actions">
                        <RowActions
                          items={actionItems}
                          onAction={(key) => handleAction(user, key)}
                          label={`${user.email} 更多操作`}
                        />
                      </span>
                    </div>
                  </div>
                )
              })
            ) : (
              <TableEmpty
                description="没有找到用户，尝试调整筛选条件或添加新用户"
                action={
                  <Button size="small" icon={<PlusOutlined />} onClick={openCreate}>
                    新建用户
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
                pageSizeOptions={[10, 20, 50, 100, 150]}
                onChange={handlePageChange}
              />
            </div>
          </div>
        ) : loading && !items.length ? (
          <TableSkeleton rows={6} />
        ) : (
        <Table<User>
          size={tablePrefs.density === 'small' ? 'small' : 'middle'}
          rowKey="id"
          columns={tablePrefs.filterColumns(columns)}
          dataSource={items}
          loading={loading}
          scroll={{ x: 1152 }}
          locale={{
            emptyText: (
              <TableEmpty
                description="没有找到用户，尝试调整筛选条件或添加新用户"
                action={
                  <Button size="small" icon={<PlusOutlined />} onClick={openCreate}>
                    新建用户
                  </Button>
                }
              />
            ),
          }}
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
            pageSizeOptions: [10, 20, 50, 100, 150],
            onChange: handlePageChange,
          }}
        />
        )}
      </div>

      {/* 新建用户 */}
      <Modal
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()}
        confirmLoading={saving}
        okText="创建用户"
        cancelText="取消"
        width={720}
        destroyOnHidden
        title="新建用户"
      >
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          创建单个用户，或批量生成随机邮箱并下载 CSV。
        </Typography.Paragraph>
        <Form<UserCreateForm> form={createForm} layout="vertical" onFinish={submitCreate} requiredMark={false}>
          <Row gutter={12}>
            <Col span={24}>
              <Form.Item label="邮箱">
                <Space.Compact style={{ width: '100%' }}>
                  <Form.Item
                    name="email_prefix"
                    noStyle
                    dependencies={['batch_count']}
                    rules={[
                      ({ getFieldValue }) => ({
                        validator(_, value) {
                          if (Number(getFieldValue('batch_count') || 1) > 1) return Promise.resolve()
                          if (!String(value || '').trim()) return Promise.reject(new Error('请输入邮箱前缀'))
                          return Promise.resolve()
                        },
                      }),
                    ]}
                  >
                    <Input
                      placeholder="账号（批量生成请留空）"
                      aria-label="邮箱前缀"
                      style={{ width: '45%' }}
                    />
                  </Form.Item>
                  <Input
                    value="@"
                    readOnly
                    disabled
                    aria-label="邮箱分隔符"
                    style={{ width: '10%', textAlign: 'center', paddingInline: 0 }}
                  />
                  <Form.Item
                    name="email_suffix"
                    noStyle
                    rules={[{ required: true, message: '请输入邮箱后缀' }]}
                  >
                    <Input placeholder="域" aria-label="邮箱后缀" style={{ width: '45%' }} />
                  </Form.Item>
                </Space.Compact>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="password" label="密码" rules={[{ min: 8, message: '密码至少 8 位' }]}>
                <Input placeholder="留空则与邮箱相同" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="plan_id" label="套餐">
                <Select
                  options={[
                    { label: '无套餐', value: 'none' },
                    ...plans.map((plan) => ({ label: plan.name, value: String(plan.id) })),
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="expired_at" label="到期时间" extra="留空表示长期有效">
                <DatePicker style={{ width: '100%' }} placeholder="选择到期日期" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="batch_count"
                label="生成数量"
                extra="大于 1 时批量生成随机邮箱，并下载 CSV"
                rules={[{ type: 'number', min: 1, max: 500, message: '数量需在 1-500 之间' }]}
              >
                <InputNumber style={{ width: '100%' }} min={1} max={500} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Suspense fallback={null}>
        <UserEditDrawer
          open={editOpen}
          user={editUser}
          onClose={() => setEditOpen(false)}
          onSaved={() => load({ keepPage: true })}
          plans={plans}
          groups={groups}
        />
      </Suspense>

      {/* 流量记录 */}
      <Modal
        open={trafficOpen}
        onCancel={() => setTrafficOpen(false)}
        footer={null}
        width={760}
        title={`流量记录${trafficUser?.email ? ` · ${trafficUser.email}` : ''}`}
      >
        <Table<UserStatRecord>
          rowKey="id"
          size="small"
          loading={trafficLoading}
          dataSource={trafficRecords}
          locale={{ emptyText: <TableEmpty description="暂无流量记录" /> }}
          columns={[
            { title: '统计日期', dataIndex: 'record_at', render: (value: number) => formatDate(value, false) },
            { title: '上行', dataIndex: 'u', render: (value: number) => formatBytes(value) },
            { title: '下行', dataIndex: 'd', render: (value: number) => formatBytes(value) },
            { title: '倍率', dataIndex: 'server_rate', render: (value: string) => `×${value}` },
            { title: '类型', dataIndex: 'record_type', render: (value: string) => (value === 'm' ? '月统计' : '日统计') },
          ]}
          styles={{ pagination: { root: { margin: '12px 0', padding: '0 16px' } } }}
          pagination={{
            current: trafficPage,
            pageSize: trafficPageSize,
            total: trafficTotal,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            onChange: (nextPage, nextSize) => {
              if (!trafficUser) return
              setTrafficPage(nextPage)
              setTrafficPageSize(nextSize)
              void loadTraffic(trafficUser.id, nextPage, nextSize)
            },
          }}
        />
      </Modal>

      {/* 批量邮件 */}
      <Modal
        open={mailOpen}
        onCancel={() => setMailOpen(false)}
        onOk={() => void submitMail()}
        confirmLoading={mailSending}
        okText="发送"
        cancelText="取消"
        title="批量发送邮件"
      >
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          将向当前筛选条件下的 {total} 位用户发送通知邮件。邮件通过队列异步发送。
        </Typography.Paragraph>
        <Form form={mailForm} layout="vertical" requiredMark={false}>
          <Form.Item name="subject" label="邮件主题" rules={[{ required: true, message: '请输入邮件主题' }]}>
            <Input placeholder="例如：服务升级通知" />
          </Form.Item>
          <Form.Item name="content" label="邮件内容" rules={[{ required: true, message: '请输入邮件内容' }]}>
            <Input.TextArea rows={5} placeholder="支持纯文本内容" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 分配订单 */}
      <Modal
        open={assignOpen}
        onCancel={() => setAssignOpen(false)}
        onOk={() => void submitAssign()}
        confirmLoading={assignLoading}
        okText="创建订单"
        cancelText="取消"
        title="分配订单"
      >
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          为指定用户手动创建订单，适用于线下收款或补偿场景。
        </Typography.Paragraph>
        <Form form={assignForm} layout="vertical" requiredMark={false}>
          <Form.Item name="email" label="用户邮箱" rules={[{ required: true, message: '请输入用户邮箱' }]}>
            <Input placeholder="user@example.com" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="plan_id" label="套餐" rules={[{ required: true, message: '请选择套餐' }]}>
                <Select options={plans.map((plan) => ({ label: plan.name, value: plan.id }))} placeholder="选择套餐" />
              </Form.Item>
            </Col>
            <Col span={12}>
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

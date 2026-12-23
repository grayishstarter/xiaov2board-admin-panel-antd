import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  App as AntdApp,
  Button,
  Checkbox,
  Col,
  Drawer,
  Flex,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Switch,
  Table,
  Tag,
  Typography,
  type TableColumnsType,
} from 'antd'
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  HolderOutlined,
  PlusOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import { dropPlan, fetchPlans, savePlan, sortPlans, updatePlan } from '@/api/plans'
import { fetchSiteConfig } from '@/api/dashboard'
import { fetchGroups, saveGroup } from '@/api/nodes'
import MobileCardList from '@/components/MobileCardList'
import RefreshButton from '@/components/RefreshButton'
import RowTextActions from '@/components/RowTextActions'
import TableEmpty from '@/components/TableEmpty'
import TableSkeleton from '@/components/TableSkeleton'
import { errorMessage } from '@/lib/http'
import { PLAN_PRICE_FIELDS } from '@/lib/constants'
import { formatMoney, getCurrencySymbol, setCurrencySymbol } from '@/lib/format'
import { usePendingIds } from '@/hooks/usePendingIds'
import { useResponsiveDrawerSize } from '@/hooks/useResponsiveDrawerSize'
import type { Plan, ServerGroup } from '@/types/api'
import TableSettings from '@/components/TableSettings'
import { useTablePrefs, type TableColumnOption } from '@/hooks/useTablePrefs'
import { useIsMobile } from '@/hooks/useIsMobile'

interface PlanFormValues {
  name: string
  content?: string
  group_id?: number
  transfer_enable?: number
  device_limit?: number | null
  speed_limit?: number | null
  capacity_limit?: number | null
  reset_traffic_method: string
  force_update?: boolean
  [key: string]: unknown
}

function pricePayload(value: unknown) {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? Math.round(num * 100) : null
}

const PLANS_COLUMN_OPTIONS: TableColumnOption[] = [
  { key: 'sort', label: '排序' },
  { key: 'show', label: '销售状态' },
  { key: 'renew', label: '续费' },
  { key: 'name', label: '名称' },
  { key: 'count', label: '统计' },
  { key: 'transfer_enable', label: '流量' },
  { key: 'device_limit', label: '设备数限制' },
  { key: 'month_price', label: '月付' },
  { key: 'quarter_price', label: '季付' },
  { key: 'half_year_price', label: '半年付' },
  { key: 'year_price', label: '年付' },
  { key: 'two_year_price', label: '两年付' },
  { key: 'three_year_price', label: '三年付' },
  { key: 'onetime_price', label: '一次性' },
  { key: 'reset_price', label: '重置包' },
  { key: 'group_id', label: '权限组' },
]

export default function PlansPage() {
  const tablePrefs = useTablePrefs('plans', PLANS_COLUMN_OPTIONS)
  const isMobile = useIsMobile()
  const { message, modal } = AntdApp.useApp()
  const drawerSize = useResponsiveDrawerSize('form')
  const [form] = Form.useForm<PlanFormValues>()

  const [items, setItems] = useState<Plan[]>([])
  const [groups, setGroups] = useState<ServerGroup[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { pendingIds, isPending, setPending } = usePendingIds<string>()

  const [formOpen, setFormOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null)
  const [saving, setSaving] = useState(false)
  const [showGroupInput, setShowGroupInput] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [creatingGroup, setCreatingGroup] = useState(false)
  const [currencySymbol, setCurrencySymbolState] = useState(getCurrencySymbol)

  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)

  const load = useCallback(async (force = false) => {
    setLoading(true)
    setError('')
    try {
      const [planList, groupList] = await Promise.all([
        fetchPlans({ force }),
        fetchGroups({ force }).catch(() => null),
      ])
      setItems(planList)
      if (groupList) setGroups(groupList)
    } catch (err) {
      setError(errorMessage(err) || '套餐加载失败')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    void fetchSiteConfig()
      .then((res) => {
        const symbol = res?.site?.currency_symbol
        if (typeof symbol === 'string' && symbol.trim()) {
          setCurrencySymbol(symbol.trim())
          setCurrencySymbolState(symbol.trim())
        }
      })
      .catch(() => undefined)
  }, [load])

  const groupMap = useMemo(() => new Map(groups.map((group) => [group.id, group.name])), [groups])

  const openCreate = () => {
    setEditingPlan(null)
    setShowGroupInput(false)
    form.resetFields()
    form.setFieldsValue({
      name: '',
      content: '',
      group_id: groups[0]?.id,
      transfer_enable: 0,
      device_limit: null,
      speed_limit: null,
      capacity_limit: null,
      reset_traffic_method: 'system',
      force_update: false,
    })
    setFormOpen(true)
  }

  const openEdit = (plan: Plan) => {
    setEditingPlan(plan)
    setShowGroupInput(false)
    form.resetFields()
    const values: Record<string, unknown> = {
      name: plan.name,
      content: plan.content || '',
      group_id: plan.group_id,
      transfer_enable: plan.transfer_enable,
      device_limit: plan.device_limit,
      speed_limit: plan.speed_limit,
      capacity_limit: plan.capacity_limit,
      reset_traffic_method:
        plan.reset_traffic_method === null || plan.reset_traffic_method === undefined
          ? 'system'
          : String(plan.reset_traffic_method),
      force_update: false,
    }
    for (const field of PLAN_PRICE_FIELDS) {
      const value = plan[field.key]
      values[field.key] = value === null || value === undefined ? null : Number(value) / 100
    }
    form.setFieldsValue(values as Partial<PlanFormValues>)
    setFormOpen(true)
  }

  const createGroup = async () => {
    const name = newGroupName.trim()
    if (!name) {
      message.error('请输入权限组名称')
      return
    }
    setCreatingGroup(true)
    try {
      await saveGroup({ name })
      const nextGroups = await fetchGroups()
      setGroups(nextGroups)
      const created = nextGroups.find((group) => group.name === name)
      if (created) form.setFieldValue('group_id', created.id)
      setNewGroupName('')
      setShowGroupInput(false)
      message.success('权限组已创建')
    } catch (err) {
      message.error(errorMessage(err) || '创建失败')
    } finally {
      setCreatingGroup(false)
    }
  }

  const submit = async (values: PlanFormValues) => {
    if (!values.name?.trim()) {
      message.error('请输入套餐名称')
      return
    }
    if (!values.group_id) {
      message.error('请选择权限组')
      return
    }
    if (!values.transfer_enable || Number(values.transfer_enable) <= 0) {
      message.error('请输入套餐流量')
      return
    }
    const payload: Record<string, unknown> = {
      name: values.name.trim(),
      content: values.content || '',
      group_id: values.group_id,
      transfer_enable: Number(values.transfer_enable),
      device_limit: values.device_limit ?? null,
      speed_limit: values.speed_limit ?? null,
      capacity_limit: values.capacity_limit ?? null,
      reset_traffic_method:
        values.reset_traffic_method === 'system' ? null : Number(values.reset_traffic_method),
    }
    for (const field of PLAN_PRICE_FIELDS) {
      payload[field.key] = pricePayload(values[field.key])
    }
    if (editingPlan) {
      payload.id = editingPlan.id
      if (values.force_update) payload.force_update = 1
    }
    setSaving(true)
    try {
      await savePlan(payload)
      message.success(editingPlan ? '套餐已保存' : '套餐已创建')
      setFormOpen(false)
      await load()
    } catch (err) {
      message.error(errorMessage(err) || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const toggleShow = async (plan: Plan) => {
    const key = `show:${plan.id}`
    if (isPending(key)) return
    setPending(key, true)
    const next = Number(plan.show) === 1 ? 0 : 1
    try {
      await updatePlan({ id: plan.id, show: next })
      setItems((list) => list.map((item) => (item.id === plan.id ? { ...item, show: next } : item)))
      message.success(next === 1 ? '套餐已上架' : '套餐已隐藏')
    } catch (err) {
      message.error(errorMessage(err) || '操作失败')
    } finally {
      setPending(key, false)
    }
  }

  const toggleRenew = async (plan: Plan) => {
    const key = `renew:${plan.id}`
    if (isPending(key)) return
    setPending(key, true)
    const next = Number(plan.renew) === 1 ? 0 : 1
    try {
      await updatePlan({ id: plan.id, renew: next })
      setItems((list) => list.map((item) => (item.id === plan.id ? { ...item, renew: next } : item)))
      message.success(next === 1 ? '已开启续费' : '已关闭续费')
    } catch (err) {
      message.error(errorMessage(err) || '操作失败')
    } finally {
      setPending(key, false)
    }
  }

  const reorder = async (ids: number[]) => {
    if (isPending('sort')) return
    setPending('sort', true)
    try {
      await sortPlans(ids)
      message.success('排序已更新')
      await load()
    } catch (err) {
      message.error(errorMessage(err) || '排序失败')
    } finally {
      setPending('sort', false)
    }
  }

  const movePlan = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= items.length) return
    const ids = items.map((item) => item.id)
    const [moved] = ids.splice(index, 1)
    ids.splice(target, 0, moved)
    void reorder(ids)
  }

  const askDelete = (plan: Plan) => {
    modal.confirm({
      title: '删除套餐？',
      content: `将删除「${plan.name}」。若该套餐下存在订单或用户，后端会拒绝删除。`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await dropPlan(plan.id)
          message.success('套餐已删除')
          await load()
        } catch (err) {
          message.error(errorMessage(err) || '删除失败')
        }
      },
    })
  }

  const handleDrop = (target: number) => {
    if (dragIndex === null || dragIndex === target) {
      setDragIndex(null)
      setOverIndex(null)
      return
    }
    const ids = items.map((item) => item.id)
    const [moved] = ids.splice(dragIndex, 1)
    ids.splice(target, 0, moved)
    setDragIndex(null)
    setOverIndex(null)
    void reorder(ids)
  }

  const resetOptions = [
    { label: '跟随系统设置', value: 'system' },
    { label: '每月1号', value: '0' },
    { label: '按月重置', value: '1' },
    { label: '不重置', value: '2' },
    { label: '每年1月1日', value: '3' },
    { label: '按年重置', value: '4' },
  ]

  const formPriceFields = [
    { key: 'month_price', label: '月付', col: 4 },
    { key: 'quarter_price', label: '季付', col: 4 },
    { key: 'half_year_price', label: '半年', col: 4 },
    { key: 'year_price', label: '年付', col: 4 },
    { key: 'two_year_price', label: '两年付', col: 4 },
    { key: 'three_year_price', label: '三年付', col: 4 },
    { key: 'onetime_price', label: '一次性', col: 12 },
    { key: 'reset_price', label: '重置包', col: 12 },
  ]

  const priceColumns: Array<{ key: keyof Plan; label: string }> = [
    { key: 'month_price', label: '月付' },
    { key: 'quarter_price', label: '季付' },
    { key: 'half_year_price', label: '半年付' },
    { key: 'year_price', label: '年付' },
    { key: 'two_year_price', label: '两年付' },
    { key: 'three_year_price', label: '三年付' },
    { key: 'onetime_price', label: '一次性' },
    { key: 'reset_price', label: '重置包' },
  ]

  const columns: TableColumnsType<Plan> = [
    {
      title: '排序',
      key: 'sort',
      width: 112,
      render: (_, _plan, index) => (
        <Flex align="center" gap={2}>
          <span
            draggable
            title="拖动排序"
            style={{ cursor: 'move', color: 'var(--v2-text-tertiary)', display: 'inline-flex' }}
            onDragStart={(event) => {
              setDragIndex(index)
              setOverIndex(index)
              event.dataTransfer.effectAllowed = 'move'
              event.dataTransfer.setData('text/plain', String(index))
            }}
            onDragEnd={() => {
              setDragIndex(null)
              setOverIndex(null)
            }}
          >
            <HolderOutlined aria-hidden="true" />
          </span>
          <Button
            type="text"
            size="small"
            icon={<ArrowUpOutlined />}
            aria-label="上移"
            title="上移"
            disabled={index === 0 || isPending('sort')}
            onClick={() => movePlan(index, -1)}
          />
          <Button
            type="text"
            size="small"
            icon={<ArrowDownOutlined />}
            aria-label="下移"
            title="下移"
            disabled={index === items.length - 1 || isPending('sort')}
            onClick={() => movePlan(index, 1)}
          />
        </Flex>
      ),
    },
    {
      title: '销售状态',
      dataIndex: 'show',
      width: 88,
      render: (_, plan) => (
        <Switch
          size="small"
          checked={Number(plan.show) === 1}
          loading={pendingIds.has(`show:${plan.id}`)}
          onChange={() => void toggleShow(plan)}
        />
      ),
    },
    {
      title: '续费',
      dataIndex: 'renew',
      width: 60,
      render: (_, plan) => (
        <Switch
          size="small"
          checked={Number(plan.renew) === 1}
          loading={pendingIds.has(`renew:${plan.id}`)}
          onChange={() => void toggleRenew(plan)}
        />
      ),
    },
    {
      title: '名称',
      dataIndex: 'name',
      width: 116,
      render: (value: string) => <Typography.Text strong>{value}</Typography.Text>,
    },
    {
      title: '统计',
      dataIndex: 'count',
      width: 76,
      render: (value?: number) => (
        <span className="v2-num-cell" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <TeamOutlined /> {value ?? 0}
        </span>
      ),
    },
    {
      title: '流量',
      dataIndex: 'transfer_enable',
      width: 84,
      render: (value: number) => <span className="v2-num-cell">{value} GB</span>,
    },
    {
      title: '设备数限制',
      dataIndex: 'device_limit',
      width: 108,
      render: (value: number | null) => (
        <span className="v2-num-cell">{value !== null && value !== undefined ? value : '-'}</span>
      ),
    },
    ...priceColumns.map((col) => ({
      title: col.label,
      dataIndex: col.key as string,
      width: 82,
      render: (value: unknown) =>
        value !== null && value !== undefined ? (
          <span className="v2-num-cell">{formatMoney(Number(value))}</span>
        ) : (
          <span className="v2-cell-sub" style={{ marginTop: 0 }}>-</span>
        ),
    })),
    {
      title: '权限组',
      dataIndex: 'group_id',
      width: 100,
      render: (value: number) => (
        <Tag style={{ marginInlineEnd: 0 }}>{groupMap.get(Number(value)) || value}</Tag>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 116,
      align: 'right' as const,
      fixed: 'right' as const,
      render: (_, plan) => (
        <RowTextActions
          items={[
            { key: 'edit', label: '编辑' },
            { key: 'delete', label: '删除', danger: true },
          ]}
          onAction={(key) => {
            if (key === 'edit') openEdit(plan)
            if (key === 'delete') askDelete(plan)
          }}
        />
      ),
    },
  ]

  return (
    <div>
      {error ? <div className="v2-alert v2-alert-danger">{error}</div> : null}

      <div className="v2-block">
        <div className="v2-block-toolbar">
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            添加订阅
          </Button>
          <div className="v2-block-toolbar-right">
            {isMobile ? null : (
              <TableSettings
                columns={PLANS_COLUMN_OPTIONS}
                hiddenKeys={tablePrefs.hiddenKeys}
                density={tablePrefs.density}
                onToggleColumn={tablePrefs.toggleColumn}
                onDensityChange={tablePrefs.setDensity}
                onReset={tablePrefs.reset}
              />
            )}
            <RefreshButton loading={loading} onClick={() => void load(true)} />
          </div>
        </div>
        {loading && !items.length ? (
          <TableSkeleton rows={6} />
        ) : isMobile ? (
          <MobileCardList busy={loading || isPending('sort')}>
            {items.length ? (
              items.map((plan, index) => (
                <div key={plan.id} className="v2-mobile-card">
                  <div className="v2-mobile-card-head">
                    <button
                      type="button"
                      className="v2-subject-link v2-mobile-card-title"
                      onClick={() => openEdit(plan)}
                    >
                      {plan.name}
                    </button>
                    <Flex align="center" gap={6}>
                      <span className="v2-mobile-card-sub">销售</span>
                      <Switch
                        size="small"
                        checked={Number(plan.show) === 1}
                        loading={pendingIds.has(`show:${plan.id}`)}
                        onChange={() => void toggleShow(plan)}
                      />
                    </Flex>
                  </div>
                  <div className="v2-mobile-card-meta">
                    <span className="v2-id-text">ID {plan.id}</span>
                    <Tag style={{ marginInlineEnd: 0 }}>
                      {groupMap.get(Number(plan.group_id)) || `#${plan.group_id}`}
                    </Tag>
                    <span>排序 {index + 1}</span>
                  </div>
                  <div className="v2-mobile-card-grid">
                    <div>
                      <span>套餐流量</span>
                      <strong>{plan.transfer_enable} GB</strong>
                    </div>
                    <div>
                      <span>设备数限制</span>
                      <strong>
                        {plan.device_limit === null || plan.device_limit === undefined
                          ? '不限制'
                          : `${plan.device_limit} 台`}
                      </strong>
                    </div>
                    <div>
                      <span>已售</span>
                      <strong>{plan.count ?? 0}</strong>
                    </div>
                    <div>
                      <span>续费</span>
                      <Switch
                        size="small"
                        checked={Number(plan.renew) === 1}
                        loading={pendingIds.has(`renew:${plan.id}`)}
                        onChange={() => void toggleRenew(plan)}
                      />
                    </div>
                  </div>
                  {priceColumns.some(
                    (col) => plan[col.key] !== null && plan[col.key] !== undefined,
                  ) ? (
                    <div className="v2-mobile-card-tags">
                      {priceColumns.map((col) => {
                        const price = plan[col.key]
                        if (price === null || price === undefined) return null
                        return (
                          <Tag key={col.key}>
                            {col.label} {formatMoney(Number(price))}
                          </Tag>
                        )
                      })}
                    </div>
                  ) : null}
                  <div className="v2-mobile-card-foot">
                    <Flex align="center" gap={2}>
                      <Button
                        size="small"
                        type="text"
                        icon={<ArrowUpOutlined />}
                        aria-label={`上移 ${plan.name}`}
                        disabled={index === 0 || isPending('sort')}
                        onClick={() => movePlan(index, -1)}
                      />
                      <Button
                        size="small"
                        type="text"
                        icon={<ArrowDownOutlined />}
                        aria-label={`下移 ${plan.name}`}
                        disabled={index === items.length - 1 || isPending('sort')}
                        onClick={() => movePlan(index, 1)}
                      />
                      <HolderOutlined
                        aria-hidden="true"
                        style={{ color: 'var(--v2-text-tertiary)', marginLeft: 4 }}
                      />
                    </Flex>
                    <RowTextActions
                      items={[
                        { key: 'edit', label: '编辑' },
                        { key: 'delete', label: '删除', danger: true },
                      ]}
                      onAction={(key) => {
                        if (key === 'edit') openEdit(plan)
                        if (key === 'delete') askDelete(plan)
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <TableEmpty
                description="还没有订阅套餐，添加套餐后用户才能购买"
                action={
                  <Button size="small" icon={<PlusOutlined />} onClick={openCreate}>
                    添加订阅
                  </Button>
                }
              />
            )}
          </MobileCardList>
        ) : (
        <Table<Plan>
          size={tablePrefs.density === 'small' ? 'small' : 'middle'}
          rowKey="id"
          columns={tablePrefs.filterColumns(columns)}
          dataSource={items}
          loading={loading}
          pagination={false}
          scroll={{ x: 'max-content' }}
          onRow={(_, index) => ({
            onDragOver: (event) => {
              event.preventDefault()
              if (index !== undefined) setOverIndex(index)
            },
            onDrop: (event) => {
              event.preventDefault()
              if (index !== undefined) handleDrop(index)
            },
            style:
              dragIndex !== null && overIndex === index && dragIndex !== index
                ? { background: 'var(--v2-primary-tint)' }
                : undefined,
          })}
        />
        )}
      </div>

      <Drawer
        open={formOpen}
        onClose={() => setFormOpen(false)}
        size={drawerSize}
        destroyOnHidden
        title={editingPlan ? '编辑订阅' : '新建订阅'}
        footer={
          <Flex justify="flex-end" gap={8}>
            <Button onClick={() => setFormOpen(false)}>取消</Button>
            <Button type="primary" loading={saving} onClick={() => form.submit()}>
              提交
            </Button>
          </Flex>
        }
      >
        <Form<PlanFormValues> form={form} layout="vertical" requiredMark={false} onFinish={submit}>
          <Form.Item name="name" label="套餐名称" rules={[{ required: true, message: '请输入套餐名称' }]}>
            <Input placeholder="请输入套餐名称" />
          </Form.Item>

          <Form.Item name="content" label="套餐描述">
            <Input.TextArea rows={4} placeholder="请输入套餐描述，支持HTML" />
          </Form.Item>

          <Typography.Text strong style={{ display: 'block', marginBottom: 12 }}>
            售价设置
          </Typography.Text>
          <Row gutter={10}>
            {formPriceFields.slice(0, 6).map((field) => (
              <Col key={field.key} xs={12} sm={8} md={4}>
                <Form.Item name={field.key} label={field.label}>
                  <InputNumber style={{ width: '100%' }} min={0} step={0.01} placeholder="留空则不出售" />
                </Form.Item>
              </Col>
            ))}
          </Row>
          <Row gutter={10}>
            {formPriceFields.slice(6).map((field) => (
              <Col key={field.key} xs={24} md={12}>
                <Form.Item name={field.key} label={field.label}>
                  <InputNumber
                    style={{ width: '100%' }}
                    min={0}
                    step={0.01}
                    suffix={currencySymbol}
                    placeholder="留空则不出售"
                  />
                </Form.Item>
              </Col>
            ))}
          </Row>

          <Form.Item
            name="transfer_enable"
            label="套餐流量"
            rules={[{ required: true, message: '请输入套餐流量' }]}
          >
            <InputNumber style={{ width: '100%' }} min={1} suffix="GB" placeholder="请输入套餐流量" />
          </Form.Item>

          <Form.Item name="device_limit" label="设备数限制">
            <InputNumber style={{ width: '100%' }} min={0} placeholder="留空则不限制" />
          </Form.Item>

          <Form.Item label="权限组" required>
            <Flex gap={8}>
              <Form.Item name="group_id" noStyle rules={[{ required: true, message: '请选择权限组' }]}>
                <Select
                  placeholder="请选择权限组"
                  style={{ flex: 1 }}
                  options={groups.map((group) => ({ label: group.name, value: group.id }))}
                />
              </Form.Item>
              <Button onClick={() => setShowGroupInput((value) => !value)} style={{ flexShrink: 0 }}>
                添加权限组
              </Button>
            </Flex>
          </Form.Item>
          {showGroupInput ? (
            <Flex gap={8} style={{ marginBottom: 16 }}>
              <Input
                value={newGroupName}
                onChange={(event) => setNewGroupName(event.target.value)}
                onPressEnter={(event) => {
                  event.preventDefault()
                  void createGroup()
                }}
                placeholder="输入权限组名称"
              />
              <Button loading={creatingGroup} onClick={() => void createGroup()}>
                保存
              </Button>
            </Flex>
          ) : null}

          <Form.Item name="reset_traffic_method" label="流量重置方式">
            <Select options={resetOptions} />
          </Form.Item>

          <Form.Item name="capacity_limit" label="最大容纳用户量">
            <InputNumber style={{ width: '100%' }} min={0} placeholder="留空则不限制" />
          </Form.Item>

          <Form.Item name="speed_limit" label="限速">
            <InputNumber style={{ width: '100%' }} min={0} suffix="Mbps" placeholder="留空则不限制" />
          </Form.Item>

          {editingPlan ? (
            <Form.Item
              name="force_update"
              valuePropName="checked"
              style={{ marginTop: 24, marginBottom: 0 }}
            >
              <Checkbox>强制更新到用户</Checkbox>
            </Form.Item>
          ) : null}
        </Form>
      </Drawer>
    </div>
  )
}

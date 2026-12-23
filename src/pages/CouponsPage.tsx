import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import {
  App as AntdApp,
  Button,
  Checkbox,
  Col,
  DatePicker,
  Flex,
  Form,
  Input,
  InputNumber,
  Modal,
  Pagination,
  Row,
  Select,
  Switch,
  Table,
  Typography,
  type TableColumnsType,
} from 'antd'
import {
  CheckOutlined,
  CopyOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { downloadCouponCsv, dropCoupon, fetchCoupons, saveCoupon, toggleCoupon } from '@/api/coupons'
import MobileCardList from '@/components/MobileCardList'
import RefreshButton from '@/components/RefreshButton'
import RowTextActions from '@/components/RowTextActions'
import StatusTag from '@/components/StatusTag'
import TableEmpty from '@/components/TableEmpty'
import TableSkeleton from '@/components/TableSkeleton'
import { fetchPlans } from '@/api/plans'
import { errorMessage, saveBlob } from '@/lib/http'
import { copyText } from '@/lib/clipboard'
import { PERIOD_OPTIONS } from '@/lib/constants'
import { formatDate, formatMoney } from '@/lib/format'
import { usePendingIds } from '@/hooks/usePendingIds'
import { useCopyFeedback } from '@/hooks/useCopyFeedback'
import type { Coupon, Plan } from '@/types/api'
import TableSettings from '@/components/TableSettings'
import { useTablePrefs, type TableColumnOption } from '@/hooks/useTablePrefs'
import { useIsMobile } from '@/hooks/useIsMobile'

interface CouponFormValues {
  name: string
  code?: string
  type: number
  value: number
  started_at: Dayjs
  ended_at: Dayjs
  limit_use?: number | null
  limit_use_with_user?: number | null
  planIds?: string[]
  periods?: string[]
  generate_count?: number
}

interface CouponModalProps {
  open: boolean
  coupon?: Coupon | null
  plans: Plan[]
  saving: boolean
  onCancel: () => void
  onSubmit: (payload: Record<string, unknown>, batch: boolean) => Promise<void>
}

function CouponModal({ open, coupon, plans, saving, onCancel, onSubmit }: CouponModalProps) {
  const [form] = Form.useForm<CouponFormValues>()
  const type = Form.useWatch('type', form)
  const codeValue = Form.useWatch('code', form)
  const generateCount = Form.useWatch('generate_count', form)
  const showCode = !generateCount
  const showGenerateCount = !coupon && !codeValue

  useEffect(() => {
    if (!open) return
    form.resetFields()
    if (coupon) {
      form.setFieldsValue({
        name: coupon.name,
        code: coupon.code,
        type: Number(coupon.type) || 1,
        value: Number(coupon.type) === 1 ? Number(coupon.value) / 100 : Number(coupon.value),
        started_at: coupon.started_at ? dayjs.unix(coupon.started_at) : dayjs(),
        ended_at: coupon.ended_at ? dayjs.unix(coupon.ended_at) : dayjs().add(7, 'day'),
        limit_use: coupon.limit_use,
        limit_use_with_user: coupon.limit_use_with_user,
        planIds: (coupon.limit_plan_ids || []).map(String),
        periods: Array.isArray(coupon.limit_period) ? coupon.limit_period : [],
        generate_count: undefined,
      })
    } else {
      form.setFieldsValue({
        name: '',
        code: '',
        type: 1,
        value: 0,
        started_at: dayjs().add(1, 'minute'),
        ended_at: dayjs().add(7, 'day'),
        limit_use: null,
        limit_use_with_user: null,
        planIds: [],
        periods: [],
        generate_count: undefined,
      })
    }
  }, [open, coupon, form])

  const handleValuesChange = (changed: Partial<CouponFormValues>) => {
    if ('code' in changed && String(changed.code || '').trim()) {
      form.setFieldValue('generate_count', undefined)
    }
    if ('generate_count' in changed && changed.generate_count) {
      form.setFieldValue('code', '')
    }
  }

  const submit = async (values: CouponFormValues) => {
    const isBatch = !coupon && Boolean(values.generate_count)
    const payload: Record<string, unknown> = {
      ...(coupon ? { id: coupon.id } : {}),
      name: values.name.trim(),
      type: Number(values.type),
      value: values.type === 1 ? Math.round(Number(values.value) * 100) : Math.trunc(Number(values.value)),
      started_at: values.started_at.unix(),
      ended_at: values.ended_at.unix(),
      limit_use: values.limit_use ?? null,
      limit_use_with_user: values.limit_use_with_user ?? null,
      limit_plan_ids: values.planIds?.length ? values.planIds : null,
      limit_period: values.periods?.length ? values.periods : null,
    }
    if (isBatch) {
      payload.generate_count = Math.trunc(Number(values.generate_count))
    } else if (values.code?.trim()) {
      payload.code = values.code.trim()
    }
    await onSubmit(payload, isBatch)
  }

  const title = coupon ? '编辑优惠券' : '新建优惠券'

  return (
    <Modal
      open={open}
      onCancel={onCancel}
      onOk={() => form.submit()}
      confirmLoading={saving}
      okText="提交"
      cancelText="取消"
      width={720}
      destroyOnHidden
      title={title}
    >
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        {coupon
          ? '编辑优惠券信息，已领取与使用记录不受影响。'
          : '金额优惠的数值单位为元，比例优惠为 0-100 的百分比；填写生成数量时将批量生成并下载 CSV。'}
      </Typography.Paragraph>
      <Form<CouponFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        onValuesChange={handleValuesChange}
        onFinish={(values) => void submit(values)}
      >
        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入优惠券名称' }]}>
              <Input placeholder="例如 国庆优惠" />
            </Form.Item>
          </Col>
          {showCode ? (
            <Col xs={24} sm={12}>
              <Form.Item name="code" label="自定义券码">
                <Input placeholder="留空随机生成" />
              </Form.Item>
            </Col>
          ) : null}
          <Col xs={24} sm={12}>
            <Form.Item name="type" label="优惠类型" rules={[{ required: true }]}>
              <Select
                options={[
                  { label: '按金额优惠', value: 1 },
                  { label: '按比例优惠', value: 2 },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              name="value"
              label={type === 2 ? '优惠比例（%）' : '优惠金额（元）'}
              rules={[
                { required: true, message: type === 2 ? '请输入优惠比例' : '请输入优惠金额' },
                {
                  validator: (_, value) => {
                    const num = Number(value)
                    if (!Number.isFinite(num) || num <= 0) return Promise.reject(new Error('请输入大于 0 的数值'))
                    if (type === 2 && num > 100) return Promise.reject(new Error('优惠比例不能超过 100%'))
                    return Promise.resolve()
                  },
                },
              ]}
            >
              <InputNumber style={{ width: '100%' }} min={0} max={type === 2 ? 100 : undefined} step={0.01} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="started_at" label="开始时间" rules={[{ required: true, message: '请选择开始时间' }]}>
              <DatePicker showTime style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              name="ended_at"
              label="结束时间"
              dependencies={['started_at']}
              rules={[
                { required: true, message: '请选择结束时间' },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    const start = getFieldValue('started_at') as Dayjs | undefined
                    if (!value || !start || value.isAfter(start)) return Promise.resolve()
                    return Promise.reject(new Error('结束时间必须晚于开始时间'))
                  },
                }),
              ]}
            >
              <DatePicker showTime style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="limit_use" label="最大使用次数">
              <InputNumber style={{ width: '100%' }} min={1} placeholder="留空表示不限" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="limit_use_with_user" label="每个用户可用次数">
              <InputNumber style={{ width: '100%' }} min={1} placeholder="留空表示不限" />
            </Form.Item>
          </Col>
          {showGenerateCount ? (
            <Col xs={24} sm={12}>
              <Form.Item
                name="generate_count"
                label="生成数量"
                rules={[{ type: 'number', min: 1, max: 500, message: '生成数量需在 1-500 之间' }]}
              >
                <InputNumber style={{ width: '100%' }} min={1} max={500} placeholder="输入数量批量生成" />
              </Form.Item>
            </Col>
          ) : null}
        </Row>

        <Form.Item name="planIds" label="指定订阅" extra="不勾选表示所有订阅可用">
          <Checkbox.Group style={{ width: '100%' }}>
            <Row gutter={[8, 8]}>
              {plans.map((plan) => (
                <Col key={plan.id} xs={12} sm={8}>
                  <Checkbox value={String(plan.id)}>
                    <Typography.Text ellipsis style={{ maxWidth: 150 }}>
                      {plan.name}
                    </Typography.Text>
                  </Checkbox>
                </Col>
              ))}
              {!plans.length ? (
                <Col span={24}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    暂无订阅
                  </Typography.Text>
                </Col>
              ) : null}
            </Row>
          </Checkbox.Group>
        </Form.Item>

        <Form.Item name="periods" label="指定周期" extra="不勾选表示所有周期可用">
          <Checkbox.Group style={{ width: '100%' }}>
            <Row gutter={[8, 8]}>
              {PERIOD_OPTIONS.map((period) => (
                <Col key={period.value} xs={12} sm={8}>
                  <Checkbox value={period.value}>{period.label}</Checkbox>
                </Col>
              ))}
            </Row>
          </Checkbox.Group>
        </Form.Item>
      </Form>
    </Modal>
  )
}

const COUPONS_COLUMN_OPTIONS: TableColumnOption[] = [
  { key: 'id', label: '#' },
  { key: 'show', label: '启用' },
  { key: 'name', label: '券名称' },
  { key: 'type', label: '类型 / 数值' },
  { key: 'code', label: '券码' },
  { key: 'limit_use', label: '剩余次数' },
  { key: 'validity', label: '有效期' },
]

export default function CouponsPage() {
  const tablePrefs = useTablePrefs('coupons', COUPONS_COLUMN_OPTIONS)
  const isMobile = useIsMobile()
  const { message, modal } = AntdApp.useApp()
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [total, setTotal] = useState(0)
  const [searchParams, setSearchParams] = useSearchParams()
  const initialParams = useRef<URLSearchParams | null>(null)
  if (!initialParams.current) initialParams.current = new URLSearchParams(searchParams)
  const initial = initialParams.current
  const initialPageSizeRaw = Number(initial.get('page_size'))
  const initialPageSize = [10, 50, 100, 150].includes(initialPageSizeRaw) ? initialPageSizeRaw : 10
  const initialPage = Math.max(1, Number(initial.get('page')) || 1)
  const [page, setPage] = useState(initialPage)
  const [pageSize, setPageSize] = useState(initialPageSize)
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
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const { pendingIds, isPending, setPending } = usePendingIds<string>()
  const { copiedKey, markCopied } = useCopyFeedback<string>()
  const [plans, setPlans] = useState<Plan[]>([])

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Coupon | null>(null)

  const load = useCallback(
    async (targetPage = page, targetSize = pageSize) => {
      setLoading(true)
      setError('')
      try {
        const result = await fetchCoupons({ current: targetPage, pageSize: targetSize })
        setCoupons(result.data)
        setTotal(result.total)
        setPage(targetPage)
        setPageSize(targetSize)
      } catch (err) {
        setError(errorMessage(err) || '优惠券加载失败')
      } finally {
        setLoading(false)
      }
    },
    [page, pageSize],
  )

  useEffect(() => {
    void load(initialPage, initialPageSize)
    void fetchPlans().then(setPlans).catch(() => setPlans([]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSubmit = async (payload: Record<string, unknown>, batch: boolean) => {
    setSaving(true)
    try {
      if (batch) {
        const blob = await downloadCouponCsv(payload)
        saveBlob(blob, `优惠券-${new Date().toISOString().slice(0, 10)}.csv`)
        message.success('优惠券已批量生成，CSV 开始下载')
      } else {
        await saveCoupon(payload)
        message.success(payload.id ? '优惠券已保存' : '优惠券已创建')
      }
      setDialogOpen(false)
      await load()
    } catch (err) {
      message.error(errorMessage(err) || '操作失败')
    } finally {
      setSaving(false)
    }
  }

  const toggle = async (coupon: Coupon) => {
    const key = String(coupon.id)
    if (isPending(key)) return
    setPending(key, true)
    try {
      await toggleCoupon(coupon.id)
      message.success(Number(coupon.show) === 1 ? '优惠券已停用' : '优惠券已启用')
      await load()
    } catch (err) {
      message.error(errorMessage(err) || '操作失败')
    } finally {
      setPending(key, false)
    }
  }

  const remove = (coupon: Coupon) => {
    modal.confirm({
      title: '删除优惠券？',
      content: `将删除「${coupon.name}」，操作不可撤销。`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await dropCoupon(coupon.id)
          message.success('优惠券已删除')
          await load()
        } catch (err) {
          message.error(errorMessage(err) || '删除失败')
        }
      },
    })
  }

  const copyCode = async (code: string) => {
    try {
      await copyText(code)
      markCopied(code)
      message.success('券码已复制')
    } catch {
      message.error('复制失败')
    }
  }

  const changePage = (nextPage: number, nextSize: number) => {
    const targetPage = nextSize !== pageSize ? 1 : nextPage
    patchQuery({
      page: targetPage === 1 ? null : targetPage,
      page_size: nextSize === 10 ? null : nextSize,
    })
    void load(targetPage, nextSize)
  }

  const columns: TableColumnsType<Coupon> = [
    {
      title: '#',
      dataIndex: 'id',
      width: 70,
      render: (value: number) => <Typography.Text type="secondary">{value}</Typography.Text>,
    },
    {
      title: '启用',
      key: 'show',
      width: 80,
      render: (_, coupon) => (
        <Switch
          size="small"
          checked={Number(coupon.show) === 1}
          loading={pendingIds.has(String(coupon.id))}
          onChange={() => void toggle(coupon)}
        />
      ),
    },
    { title: '券名称', dataIndex: 'name', width: 160 },
    {
      title: '类型 / 数值',
      key: 'type',
      width: 156,
      render: (_, coupon) => (
        <Flex align="center" gap={8}>
          <StatusTag tone={Number(coupon.type) === 1 ? 'info' : 'neutral'} dot={false}>
            {Number(coupon.type) === 1 ? '金额' : '比例'}
          </StatusTag>
          <span className="v2-num-cell" style={{ fontWeight: 600 }}>
            {Number(coupon.type) === 1 ? formatMoney(coupon.value) : `${coupon.value}%`}
          </span>
        </Flex>
      ),
    },
    {
      title: '券码',
      dataIndex: 'code',
      render: (code: string) => (
        <Flex align="center" gap={4}>
          <code className="v2-mono">{code}</code>
          <Button
            type="text"
            size="small"
            aria-label={copiedKey === code ? '券码已复制' : '复制券码'}
            title={copiedKey === code ? '已复制' : '复制券码'}
            icon={
              copiedKey === code ? (
                <CheckOutlined style={{ fontSize: 12, color: 'var(--v2-primary)' }} />
              ) : (
                <CopyOutlined style={{ fontSize: 12 }} />
              )
            }
            style={{ flexShrink: 0 }}
            onClick={() => void copyCode(code)}
          />
        </Flex>
      ),
    },
    {
      title: '剩余次数',
      dataIndex: 'limit_use',
      width: 90,
      render: (value: number | null) => (
        <span className="v2-num-cell">{value === null ? '无限' : value}</span>
      ),
    },
    {
      title: '有效期',
      key: 'validity',
      width: 250,
      render: (_, coupon) => (
        <span className="v2-num-cell" style={{ color: 'var(--v2-text-tertiary)', fontSize: 12 }}>
          {formatDate(coupon.started_at)} ~ {formatDate(coupon.ended_at)}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 116,
      align: 'right',
      fixed: 'right',
      render: (_, coupon) => (
        <RowTextActions
          items={[
            { key: 'edit', label: '编辑' },
            { key: 'delete', label: '删除', danger: true },
          ]}
          onAction={(key) => {
            if (key === 'edit') {
              setEditing(coupon)
              setDialogOpen(true)
            }
            if (key === 'delete') remove(coupon)
          }}
        />
      ),
    },
  ]

  return (
    <div>
      <div className="v2-block">
        <div className="v2-block-toolbar">
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditing(null)
              setDialogOpen(true)
            }}
          >
            添加优惠券
          </Button>
          <div className="v2-block-toolbar-right">
            {isMobile ? null : (
              <TableSettings
                columns={COUPONS_COLUMN_OPTIONS}
                hiddenKeys={tablePrefs.hiddenKeys}
                density={tablePrefs.density}
                onToggleColumn={tablePrefs.toggleColumn}
                onDensityChange={tablePrefs.setDensity}
                onReset={tablePrefs.reset}
              />
            )}
            <RefreshButton loading={loading} onClick={() => void load()} />
          </div>
        </div>
        {error ? <div className="v2-alert v2-alert-danger v2-block-alert">{error}</div> : null}
        {loading && !coupons.length ? (
          <TableSkeleton rows={6} />
        ) : isMobile ? (
          <MobileCardList busy={loading}>
            {coupons.length ? (
              coupons.map((coupon) => (
                <div key={coupon.id} className="v2-mobile-card">
                  <div className="v2-mobile-card-head">
                    <span className="v2-mobile-card-title" title={coupon.name}>
                      {coupon.name}
                    </span>
                    <Switch
                      size="small"
                      checked={Number(coupon.show) === 1}
                      loading={pendingIds.has(String(coupon.id))}
                      onChange={() => void toggle(coupon)}
                    />
                  </div>
                  <div className="v2-mobile-card-meta">
                    <span className="v2-id-text">#{coupon.id}</span>
                    <StatusTag tone={Number(coupon.type) === 1 ? 'info' : 'neutral'} dot={false}>
                      {Number(coupon.type) === 1 ? '金额' : '比例'}
                    </StatusTag>
                    <span className="v2-num-cell" style={{ fontWeight: 600 }}>
                      {Number(coupon.type) === 1
                        ? formatMoney(coupon.value)
                        : `${coupon.value}%`}
                    </span>
                  </div>
                  <div className="v2-mobile-card-grid">
                    <div>
                      <span>剩余次数</span>
                      <strong>{coupon.limit_use === null ? '无限' : coupon.limit_use}</strong>
                    </div>
                    <div>
                      <span>启用状态</span>
                      <strong>{Number(coupon.show) === 1 ? '已启用' : '已停用'}</strong>
                    </div>
                    <div className="is-full">
                      <span>券码</span>
                      <Flex align="center" gap={4} style={{ minWidth: 0 }}>
                        <code className="v2-mono" style={{ wordBreak: 'break-all' }}>
                          {coupon.code}
                        </code>
                        <Button
                          type="text"
                          size="small"
                          aria-label={copiedKey === coupon.code ? '券码已复制' : '复制券码'}
                          title={copiedKey === coupon.code ? '已复制' : '复制券码'}
                          icon={
                            copiedKey === coupon.code ? (
                              <CheckOutlined style={{ fontSize: 12, color: 'var(--v2-primary)' }} />
                            ) : (
                              <CopyOutlined style={{ fontSize: 12 }} />
                            )
                          }
                          style={{ flexShrink: 0 }}
                          onClick={() => void copyCode(coupon.code)}
                        />
                      </Flex>
                    </div>
                    <div className="is-full">
                      <span>有效期</span>
                      <strong style={{ fontSize: 12, fontWeight: 500 }}>
                        {formatDate(coupon.started_at)} ~ {formatDate(coupon.ended_at)}
                      </strong>
                    </div>
                  </div>
                  <div className="v2-mobile-card-foot">
                    <span className="v2-mobile-card-sub">
                      创建 {formatDate(coupon.created_at)}
                    </span>
                    <RowTextActions
                      items={[
                        { key: 'edit', label: '编辑' },
                        { key: 'delete', label: '删除', danger: true },
                      ]}
                      onAction={(key) => {
                        if (key === 'edit') {
                          setEditing(coupon)
                          setDialogOpen(true)
                        }
                        if (key === 'delete') remove(coupon)
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <TableEmpty description="还没有优惠券，创建一张优惠券后用户在结算时可输入券码抵扣" />
            )}
            <div className="v2-mobile-pagination">
              <Pagination
                size="small"
                current={page}
                pageSize={pageSize}
                total={total}
                showSizeChanger
                pageSizeOptions={[10, 50, 100, 150]}
                showTotal={(value) => `共 ${value} 条`}
                onChange={changePage}
              />
            </div>
          </MobileCardList>
        ) : (
        <Table<Coupon>
          size={tablePrefs.density === 'small' ? 'small' : 'middle'}
          rowKey="id"
          columns={tablePrefs.filterColumns(columns)}
          dataSource={coupons}
          loading={loading}
          scroll={{ x: 984 }}
          locale={{ emptyText: <TableEmpty description="还没有优惠券，创建一张优惠券后用户在结算时可输入券码抵扣" /> }}
          styles={{ pagination: { root: { margin: '12px 0', padding: '0 16px' } } }}
          pagination={{
            current: page,
            pageSize,
            total,
            size: 'small',
            showSizeChanger: true,
            pageSizeOptions: [10, 50, 100, 150],
            showTotal: (value) => `共 ${value} 条`,
            onChange: changePage,
          }}
        />
        )}
      </div>

      <CouponModal
        open={dialogOpen}
        coupon={editing}
        plans={plans}
        saving={saving}
        onCancel={() => setDialogOpen(false)}
        onSubmit={handleSubmit}
      />
    </div>
  )
}

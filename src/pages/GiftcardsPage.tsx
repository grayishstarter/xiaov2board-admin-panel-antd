import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import {
  App as AntdApp,
  Button,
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
import { downloadGiftcardCsv, dropGiftcard, fetchGiftcards, saveGiftcard } from '@/api/giftcards'
import { fetchPlans } from '@/api/plans'
import { errorMessage, saveBlob } from '@/lib/http'
import { copyText } from '@/lib/clipboard'
import { useCopyFeedback } from '@/hooks/useCopyFeedback'
import MobileCardList from '@/components/MobileCardList'
import RefreshButton from '@/components/RefreshButton'
import RowTextActions from '@/components/RowTextActions'
import StatusTag from '@/components/StatusTag'
import TableEmpty from '@/components/TableEmpty'
import TableSkeleton from '@/components/TableSkeleton'
import { formatDate, formatMoney } from '@/lib/format'
import type { Giftcard, Plan } from '@/types/api'
import TableSettings from '@/components/TableSettings'
import { useTablePrefs, type TableColumnOption } from '@/hooks/useTablePrefs'
import { useIsMobile } from '@/hooks/useIsMobile'

const TYPE_LABELS: Record<number, string> = {
  1: '余额',
  2: '时长',
  3: '流量',
  4: '重置流量',
  5: '一次性套餐',
}

function valueText(card: Giftcard) {
  const type = Number(card.type)
  if (type === 1) return formatMoney(card.value)
  if (type === 2) return `${card.value ?? 0} 天`
  if (type === 3) return `${card.value ?? 0} GB`
  if (type === 4) return '—'
  if (type === 5) return card.value ? `${card.value} 天` : '跟随套餐周期'
  return String(card.value ?? '—')
}

function usedCount(card: Giftcard) {
  if (Array.isArray(card.used_user_ids)) return card.used_user_ids.length
  if (typeof card.used_user_ids === 'string' && card.used_user_ids) {
    try {
      const parsed = JSON.parse(card.used_user_ids)
      return Array.isArray(parsed) ? parsed.length : 0
    } catch {
      return 0
    }
  }
  return 0
}

interface GiftcardFormValues {
  name: string
  code?: string
  type: number
  value?: number | null
  planId?: string
  started_at: Dayjs
  ended_at: Dayjs
  limit_use?: number | null
  generate_count?: number
}

interface GiftcardModalProps {
  open: boolean
  giftcard?: Giftcard | null
  plans: Plan[]
  saving: boolean
  onCancel: () => void
  onSubmit: (payload: Record<string, unknown>, batch: boolean) => Promise<void>
}

function GiftcardModal({ open, giftcard, plans, saving, onCancel, onSubmit }: GiftcardModalProps) {
  const [form] = Form.useForm<GiftcardFormValues>()
  const type = Form.useWatch('type', form) ?? 1
  const codeValue = Form.useWatch('code', form)
  const generateCount = Form.useWatch('generate_count', form)
  const showCode = !generateCount
  const showGenerateCount = !giftcard && !codeValue

  useEffect(() => {
    if (!open) return
    form.resetFields()
    if (giftcard) {
      form.setFieldsValue({
        name: giftcard.name,
        code: giftcard.code,
        type: Number(giftcard.type) || 1,
        value: Number(giftcard.type) === 1 ? Number(giftcard.value || 0) / 100 : Number(giftcard.value || 0),
        planId: giftcard.plan_id ? String(giftcard.plan_id) : undefined,
        started_at: giftcard.started_at ? dayjs.unix(giftcard.started_at) : dayjs(),
        ended_at: giftcard.ended_at ? dayjs.unix(giftcard.ended_at) : dayjs().add(7, 'day'),
        limit_use: giftcard.limit_use,
        generate_count: undefined,
      })
    } else {
      form.setFieldsValue({
        name: '',
        code: '',
        type: 1,
        value: 0,
        planId: undefined,
        started_at: dayjs().add(1, 'minute'),
        ended_at: dayjs().add(7, 'day'),
        limit_use: null,
        generate_count: undefined,
      })
    }
  }, [open, giftcard, form])

  const handleValuesChange = (changed: Partial<GiftcardFormValues>) => {
    if ('code' in changed && String(changed.code || '').trim()) {
      form.setFieldValue('generate_count', undefined)
    }
    if ('generate_count' in changed && changed.generate_count) {
      form.setFieldValue('code', '')
    }
  }

  const valueLabel =
    type === 1
      ? '余额数值（元）'
      : type === 2
        ? '增加时长（天）'
        : type === 3
          ? '增加流量（GB）'
          : type === 5
            ? '套餐时长（天，0 表示跟随套餐周期）'
            : '数值'

  const submit = async (values: GiftcardFormValues) => {
    let value: number | null = null
    if (values.type === 1) value = Math.round(Number(values.value || 0) * 100)
    else if (values.type === 2 || values.type === 3 || values.type === 5) {
      value = Math.trunc(Number(values.value || 0))
    }
    const isBatch = !giftcard && Boolean(values.generate_count)
    const payload: Record<string, unknown> = {
      ...(giftcard ? { id: giftcard.id } : {}),
      name: values.name.trim(),
      type: Number(values.type),
      value,
      plan_id: values.type === 5 && values.planId ? Number(values.planId) : null,
      started_at: values.started_at.unix(),
      ended_at: values.ended_at.unix(),
      limit_use: values.limit_use ?? null,
    }
    if (isBatch) payload.generate_count = Math.trunc(Number(values.generate_count))
    else if (values.code?.trim()) payload.code = values.code.trim()
    await onSubmit(payload, isBatch)
  }

  const title = giftcard ? '编辑礼品卡' : '新建礼品卡'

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
        {giftcard
          ? '编辑礼品卡信息，已兑换记录不受影响。'
          : '填写生成数量时将批量生成并下载 CSV；留空则创建单张礼品卡。'}
      </Typography.Paragraph>
      <Form<GiftcardFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        onValuesChange={handleValuesChange}
        onFinish={(values) => void submit(values)}
      >
        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入礼品卡名称' }]}>
              <Input placeholder="例如 新年礼品卡" />
            </Form.Item>
          </Col>
          {showCode ? (
            <Col xs={24} sm={12}>
              <Form.Item name="code" label="自定义卡密">
                <Input placeholder="留空随机生成" />
              </Form.Item>
            </Col>
          ) : null}
          <Col xs={24} sm={12}>
            <Form.Item name="type" label="礼品卡类型" rules={[{ required: true }]}>
              <Select
                options={[
                  { label: '增加账户余额', value: 1 },
                  { label: '增加订阅时长', value: 2 },
                  { label: '增加套餐流量', value: 3 },
                  { label: '重置套餐流量', value: 4 },
                  { label: '一次性套餐', value: 5 },
                ]}
              />
            </Form.Item>
          </Col>
          {type !== 4 ? (
            <Col xs={24} sm={12}>
              <Form.Item
                name="value"
                label={valueLabel}
                rules={[
                  {
                    validator: (_, value) => {
                      if (value === null || value === undefined) return Promise.reject(new Error('请输入有效的数值'))
                      if (Number(value) < 0) return Promise.reject(new Error('数值不能小于 0'))
                      return Promise.resolve()
                    },
                  },
                ]}
              >
                <InputNumber style={{ width: '100%' }} min={0} step={type === 1 ? 0.01 : 1} />
              </Form.Item>
            </Col>
          ) : null}
          {type === 5 ? (
            <Col xs={24} sm={12}>
              <Form.Item
                name="planId"
                label="指定订阅"
                rules={[{ required: true, message: '一次性套餐必须选择订阅' }]}
              >
                <Select
                  placeholder="选择订阅"
                  options={plans.map((plan) => ({ label: plan.name, value: String(plan.id) }))}
                />
              </Form.Item>
            </Col>
          ) : null}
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
      </Form>
    </Modal>
  )
}

const GIFTCARDS_COLUMN_OPTIONS: TableColumnOption[] = [
  { key: 'id', label: '#' },
  { key: 'name', label: '名称' },
  { key: 'type', label: '类型' },
  { key: 'value', label: '数值' },
  { key: 'plan', label: '套餐' },
  { key: 'code', label: '卡密' },
  { key: 'limit', label: '剩余次数' },
  { key: 'validity', label: '有效期' },
]

export default function GiftcardsPage() {
  const tablePrefs = useTablePrefs('giftcards', GIFTCARDS_COLUMN_OPTIONS)
  const isMobile = useIsMobile()
  const { message, modal } = AntdApp.useApp()
  const [cards, setCards] = useState<Giftcard[]>([])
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
  const { copiedKey, markCopied } = useCopyFeedback<string>()
  const [error, setError] = useState('')
  const [plans, setPlans] = useState<Plan[]>([])
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Giftcard | null>(null)

  const load = useCallback(
    async (targetPage = page, targetSize = pageSize) => {
      setLoading(true)
      setError('')
      try {
        const result = await fetchGiftcards({ current: targetPage, pageSize: targetSize })
        setCards(result.data)
        setTotal(result.total)
        setPage(targetPage)
        setPageSize(targetSize)
      } catch (err) {
        setError(errorMessage(err) || '礼品卡加载失败')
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
        const blob = await downloadGiftcardCsv(payload)
        saveBlob(blob, `礼品卡-${new Date().toISOString().slice(0, 10)}.csv`)
        message.success('礼品卡已批量生成，CSV 开始下载')
      } else {
        await saveGiftcard(payload)
        message.success(payload.id ? '礼品卡已保存' : '礼品卡已创建')
      }
      setDialogOpen(false)
      await load()
    } catch (err) {
      message.error(errorMessage(err) || '操作失败')
    } finally {
      setSaving(false)
    }
  }

  const remove = (card: Giftcard) => {
    modal.confirm({
      title: '删除礼品卡？',
      content: `将删除「${card.name}」，已兑换记录不受影响。`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await dropGiftcard(card.id)
          message.success('礼品卡已删除')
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
      message.success('卡密已复制')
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

  const planMap = new Map(plans.map((plan) => [plan.id, plan.name]))

  const columns: TableColumnsType<Giftcard> = [
    {
      title: '#',
      dataIndex: 'id',
      width: 60,
      render: (value: number) => <span className="v2-id-text">{value}</span>,
    },
    { title: '名称', dataIndex: 'name', width: 140 },
    {
      title: '类型',
      dataIndex: 'type',
      width: 112,
      render: (value: number) => (
        <StatusTag tone="neutral" dot={false}>
          {TYPE_LABELS[Number(value)] || value}
        </StatusTag>
      ),
    },
    {
      title: '数值',
      key: 'value',
      width: 118,
      render: (_, card) => <span className="v2-num-cell">{valueText(card)}</span>,
    },
    {
      title: '套餐',
      key: 'plan',
      width: 110,
      render: (_, card) =>
        Number(card.type) === 5 ? planMap.get(Number(card.plan_id)) || `#${card.plan_id}` : '—',
    },
    {
      title: '卡密',
      dataIndex: 'code',
      width: 160,
      render: (code: string) => (
        <Flex align="center" gap={4}>
          <code className="v2-mono" style={{ whiteSpace: 'nowrap' }}>
            {code}
          </code>
          <Button
            type="text"
            size="small"
            aria-label={copiedKey === code ? '卡密已复制' : '复制卡密'}
            title={copiedKey === code ? '已复制' : '复制卡密'}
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
      key: 'limit',
      width: 128,
      render: (_, card) => (
        <>
          <span className="v2-num-cell">{card.limit_use === null ? '无限' : card.limit_use}</span>
          {usedCount(card) ? (
            <span className="v2-cell-sub">已兑换 {usedCount(card)}</span>
          ) : null}
        </>
      ),
    },
    {
      title: '有效期',
      key: 'validity',
      width: 236,
      render: (_, card) => (
        <span className="v2-num-cell" style={{ color: 'var(--v2-text-tertiary)', fontSize: 12 }}>
          {formatDate(card.started_at)} ~ {formatDate(card.ended_at)}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 116,
      align: 'right',
      fixed: 'right',
      render: (_, card) => (
        <RowTextActions
          items={[
            { key: 'edit', label: '编辑' },
            { key: 'delete', label: '删除', danger: true },
          ]}
          onAction={(key) => {
            if (key === 'edit') {
              setEditing(card)
              setDialogOpen(true)
            }
            if (key === 'delete') remove(card)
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
            添加礼品卡
          </Button>
          <div className="v2-block-toolbar-right">
            {isMobile ? null : (
              <TableSettings
                columns={GIFTCARDS_COLUMN_OPTIONS}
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
        {loading && !cards.length ? (
          <TableSkeleton rows={6} />
        ) : isMobile ? (
          <MobileCardList busy={loading}>
            {cards.length ? (
              cards.map((card) => (
                <div key={card.id} className="v2-mobile-card">
                  <div className="v2-mobile-card-head">
                    <span className="v2-mobile-card-title" title={card.name}>
                      {card.name}
                    </span>
                    <StatusTag tone="neutral" dot={false}>
                      {TYPE_LABELS[Number(card.type)] || card.type}
                    </StatusTag>
                  </div>
                  <div className="v2-mobile-card-meta">
                    <span className="v2-id-text">#{card.id}</span>
                    <span className="v2-num-cell">{valueText(card)}</span>
                    {Number(card.type) === 5 ? (
                      <span>
                        套餐 {planMap.get(Number(card.plan_id)) || `#${card.plan_id}`}
                      </span>
                    ) : null}
                  </div>
                  <div className="v2-mobile-card-grid">
                    <div>
                      <span>剩余次数</span>
                      <strong>{card.limit_use === null ? '无限' : card.limit_use}</strong>
                    </div>
                    <div>
                      <span>已兑换</span>
                      <strong>{usedCount(card)}</strong>
                    </div>
                    <div className="is-full">
                      <span>卡密</span>
                      <Flex align="center" gap={4} style={{ minWidth: 0 }}>
                        <code className="v2-mono" style={{ wordBreak: 'break-all' }}>
                          {card.code}
                        </code>
                        <Button
                          type="text"
                          size="small"
                          aria-label={copiedKey === card.code ? '卡密已复制' : '复制卡密'}
                          title={copiedKey === card.code ? '已复制' : '复制卡密'}
                          icon={
                            copiedKey === card.code ? (
                              <CheckOutlined style={{ fontSize: 12, color: 'var(--v2-primary)' }} />
                            ) : (
                              <CopyOutlined style={{ fontSize: 12 }} />
                            )
                          }
                          style={{ flexShrink: 0 }}
                          onClick={() => void copyCode(card.code)}
                        />
                      </Flex>
                    </div>
                    <div className="is-full">
                      <span>有效期</span>
                      <strong style={{ fontSize: 12, fontWeight: 500 }}>
                        {formatDate(card.started_at)} ~ {formatDate(card.ended_at)}
                      </strong>
                    </div>
                  </div>
                  <div className="v2-mobile-card-foot">
                    <span className="v2-mobile-card-sub">
                      创建 {formatDate(card.created_at)}
                    </span>
                    <RowTextActions
                      items={[
                        { key: 'edit', label: '编辑' },
                        { key: 'delete', label: '删除', danger: true },
                      ]}
                      onAction={(key) => {
                        if (key === 'edit') {
                          setEditing(card)
                          setDialogOpen(true)
                        }
                        if (key === 'delete') remove(card)
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <TableEmpty description="还没有礼品卡，生成礼品卡后用户可在前台兑换余额、时长、流量或订阅" />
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
        <Table<Giftcard>
          size={tablePrefs.density === 'small' ? 'small' : 'middle'}
          rowKey="id"
          columns={tablePrefs.filterColumns(columns)}
          dataSource={cards}
          loading={loading}
          scroll={{ x: 1132 }}
          locale={{ emptyText: <TableEmpty description="还没有礼品卡，生成礼品卡后用户可在前台兑换余额、时长、流量或订阅" /> }}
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

      <GiftcardModal
        open={dialogOpen}
        giftcard={editing}
        plans={plans}
        saving={saving}
        onCancel={() => setDialogOpen(false)}
        onSubmit={handleSubmit}
      />
    </div>
  )
}

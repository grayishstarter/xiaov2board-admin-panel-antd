import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Alert,
  App as AntdApp,
  Button,
  Col,
  Flex,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Skeleton,
  Switch,
  Table,
  Typography,
  type TableColumnsType,
} from 'antd'
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  CheckOutlined,
  CopyOutlined,
  HolderOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import {
  dropPayment,
  fetchPaymentForm,
  fetchPaymentMethods,
  fetchPayments,
  savePayment,
  sortPayments,
  togglePayment,
} from '@/api/settings'
import { errorMessage } from '@/lib/http'
import { copyText } from '@/lib/clipboard'
import MobileCardList from '@/components/MobileCardList'
import RefreshButton from '@/components/RefreshButton'
import RowTextActions from '@/components/RowTextActions'
import StatusTag from '@/components/StatusTag'
import TableEmpty from '@/components/TableEmpty'
import TableSkeleton from '@/components/TableSkeleton'
import { formatMoney } from '@/lib/format'
import { usePendingIds } from '@/hooks/usePendingIds'
import { useCopyFeedback } from '@/hooks/useCopyFeedback'
import type { Payment, PaymentFormField } from '@/types/api'
import TableSettings from '@/components/TableSettings'
import { useTablePrefs, type TableColumnOption } from '@/hooks/useTablePrefs'
import { useIsMobile } from '@/hooks/useIsMobile'

interface PaymentFormState {
  name: string
  payment: string
  icon: string
  notify_domain: string
  handling_fee_fixed: number | string
  handling_fee_percent: number | string
}

function parsePaymentConfig(value: Payment['config']): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) return { ...value }
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return { ...(parsed as Record<string, unknown>) }
      }
    } catch {
      // 历史配置不是合法 JSON 时忽略，保存时以表单字段为准
    }
  }
  return {}
}

function isEditablePaymentField(field: PaymentFormField): boolean {
  return !field.type || ['input', 'text', 'string'].includes(String(field.type))
}

const PAYMENT_CONFIG_COLUMN_OPTIONS: TableColumnOption[] = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: '名称' },
  { key: 'payment', label: '网关' },
  { key: 'fee', label: '手续费' },
  { key: 'notify_url', label: '通知地址' },
  { key: 'enable', label: '状态' },
]

export default function PaymentConfigPage() {
  const tablePrefs = useTablePrefs('payment-config', PAYMENT_CONFIG_COLUMN_OPTIONS)
  const isMobile = useIsMobile()
  const { message, modal } = AntdApp.useApp()

  const [payments, setPayments] = useState<Payment[]>([])
  const [methods, setMethods] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { pendingIds, isPending, setPending } = usePendingIds<string>()
  const { copiedKey, markCopied } = useCopyFeedback<string>()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Payment | null>(null)
  const [configBase, setConfigBase] = useState<Record<string, unknown>>({})
  const [form, setForm] = useState<PaymentFormState>({
    name: '',
    payment: '',
    icon: '',
    notify_domain: '',
    handling_fee_fixed: 0,
    handling_fee_percent: '',
  })
  const [fields, setFields] = useState<Record<string, PaymentFormField>>({})
  const [values, setValues] = useState<Record<string, string>>({})
  const [formLoading, setFormLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)

  const loadPayments = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setPayments(await fetchPayments())
    } catch (err) {
      setError(errorMessage(err) || '支付方式加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadPaymentMethods = useCallback(async (): Promise<string[]> => {
    try {
      const list = await fetchPaymentMethods()
      setMethods(list)
      return list
    } catch {
      setMethods([])
      return []
    }
  }, [])

  useEffect(() => {
    void loadPayments()
  }, [loadPayments])

  const methodOptions = useMemo(() => {
    const list = [...methods]
    if (editing?.payment && !list.includes(editing.payment)) list.unshift(editing.payment)
    return list.map((item) => ({ label: item, value: item }))
  }, [methods, editing])

  const loadForm = async (
    payment: string,
    id?: number,
    baseConfig: Record<string, unknown> = {},
  ) => {
    if (!payment) {
      setFields({})
      setValues({})
      return
    }
    setFormLoading(true)
    try {
      const data = await fetchPaymentForm({ payment, ...(id ? { id } : {}) })
      setFields(data ?? {})
      const nextValues: Record<string, string> = {}
      for (const [key, field] of Object.entries(data ?? {})) {
        if (!isEditablePaymentField(field)) continue
        nextValues[key] = String(field.value ?? baseConfig[key] ?? '')
      }
      setValues(nextValues)
    } catch (err) {
      setFields({})
      setValues({})
      message.error(errorMessage(err) || '网关配置表单加载失败')
    } finally {
      setFormLoading(false)
    }
  }

  const openCreate = async () => {
    const paymentMethods = await loadPaymentMethods()
    setEditing(null)
    setConfigBase({})
    const gateway = paymentMethods[0] || ''
    setForm({
      name: '',
      payment: gateway,
      icon: '',
      notify_domain: '',
      handling_fee_fixed: 0,
      handling_fee_percent: '',
    })
    setFields({})
    setValues({})
    setDialogOpen(true)
    void loadForm(gateway)
  }

  const openEdit = (payment: Payment) => {
    const baseConfig = parsePaymentConfig(payment.config)
    setEditing(payment)
    setConfigBase(baseConfig)
    setForm({
      name: payment.name,
      payment: payment.payment,
      icon: payment.icon || '',
      notify_domain: payment.notify_domain || '',
      handling_fee_fixed: Number(payment.handling_fee_fixed || 0) / 100,
      handling_fee_percent:
        payment.handling_fee_percent === null || payment.handling_fee_percent === undefined
          ? ''
          : Number(payment.handling_fee_percent),
    })
    setFields({})
    setValues({})
    setDialogOpen(true)
    void loadPaymentMethods()
    void loadForm(payment.payment, payment.id, baseConfig)
  }

  const changeGateway = (gateway: string) => {
    if (!gateway || gateway === form.payment) return
    setForm((prev) => ({ ...prev, payment: gateway }))
    setValues({})
    void loadForm(gateway, editing?.id, configBase)
  }

  const submit = async () => {
    if (!form.name.trim()) {
      message.error('请输入支付方式名称')
      return
    }
    if (!form.payment) {
      message.error('请选择支付网关')
      return
    }
    const config: Record<string, unknown> = { ...configBase }
    for (const [key, field] of Object.entries(fields)) {
      if (!isEditablePaymentField(field)) continue
      config[key] = String(values[key] ?? '')
    }
    const percent = Number(form.handling_fee_percent)
    setSaving(true)
    try {
      await savePayment({
        ...(editing ? { id: editing.id } : {}),
        name: form.name.trim(),
        icon: form.icon || null,
        payment: form.payment,
        config,
        notify_domain: form.notify_domain || null,
        handling_fee_fixed: Math.round(Number(form.handling_fee_fixed || 0) * 100),
        handling_fee_percent:
          form.handling_fee_percent === '' || !Number.isFinite(percent) || percent <= 0
            ? null
            : percent,
      })
      message.success(editing ? '支付方式已保存' : '支付方式已添加')
      setDialogOpen(false)
      await loadPayments()
    } catch (err) {
      message.error(errorMessage(err) || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const toggle = async (payment: Payment) => {
    const key = String(payment.id)
    if (isPending(key)) return
    setPending(key, true)
    try {
      await togglePayment(payment.id)
      message.success(Number(payment.enable) === 1 ? '支付方式已停用' : '支付方式已启用')
      await loadPayments()
    } catch (err) {
      message.error(errorMessage(err) || '操作失败')
    } finally {
      setPending(key, false)
    }
  }

  const remove = (payment: Payment) => {
    modal.confirm({
      title: '删除支付方式？',
      content: `将删除「${payment.name}」，操作不可撤销。`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await dropPayment(payment.id)
          message.success('支付方式已删除')
          await loadPayments()
        } catch (err) {
          message.error(errorMessage(err) || '删除失败')
        }
      },
    })
  }

  const reorder = async (ids: number[]) => {
    if (isPending('sort')) return
    setPending('sort', true)
    try {
      await sortPayments(ids)
      message.success('排序已更新')
      await loadPayments()
    } catch (err) {
      message.error(errorMessage(err) || '排序失败')
    } finally {
      setPending('sort', false)
    }
  }

  const movePayment = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= payments.length) return
    const ids = payments.map((item) => item.id)
    const [moved] = ids.splice(index, 1)
    ids.splice(target, 0, moved)
    void reorder(ids)
  }

  const handleDrop = (target: number) => {
    if (dragIndex === null || dragIndex === target) {
      setDragIndex(null)
      setOverIndex(null)
      return
    }
    const ids = payments.map((item) => item.id)
    const [moved] = ids.splice(dragIndex, 1)
    ids.splice(target, 0, moved)
    setDragIndex(null)
    setOverIndex(null)
    void reorder(ids)
  }

  const copyNotify = async (url: string | undefined, key: string) => {
    if (!url) return
    try {
      await copyText(url)
      markCopied(key)
      message.success('通知地址已复制')
    } catch {
      message.error('复制失败')
    }
  }

  const columns: TableColumnsType<Payment> = [
    {
      title: 'ID',
      dataIndex: 'id',
      width: 116,
      render: (value: number, _payment, index) => (
        <Flex align="center" gap={2}>
          <HolderOutlined aria-hidden="true" style={{ color: 'var(--v2-text-tertiary)', cursor: 'grab' }} />
          <Button
            type="text"
            size="small"
            icon={<ArrowUpOutlined />}
            aria-label="上移"
            title="上移"
            disabled={index === 0 || isPending('sort')}
            onClick={(event) => {
              event.stopPropagation()
              movePayment(index, -1)
            }}
          />
          <Button
            type="text"
            size="small"
            icon={<ArrowDownOutlined />}
            aria-label="下移"
            title="下移"
            disabled={index === payments.length - 1 || isPending('sort')}
            onClick={(event) => {
              event.stopPropagation()
              movePayment(index, 1)
            }}
          />
          <span className="v2-id-text" style={{ marginLeft: 4 }}>
            {value}
          </span>
        </Flex>
      ),
    },
    { title: '名称', dataIndex: 'name', width: 140 },
    {
      title: '网关',
      dataIndex: 'payment',
      width: 128,
      render: (value: string) => (
        <StatusTag tone="neutral" dot={false} className="v2-mono">
          {value}
        </StatusTag>
      ),
    },
    {
      title: '手续费',
      key: 'fee',
      width: 132,
      render: (_, payment) => (
        <div>
          <span className="v2-num-cell">{formatMoney(payment.handling_fee_fixed)}</span>
          <span className="v2-cell-sub">
            {payment.handling_fee_percent ? `${payment.handling_fee_percent}%` : '无百分比'}
          </span>
        </div>
      ),
    },
    {
      title: '通知地址',
      dataIndex: 'notify_url',
      render: (url: string | undefined, payment: Payment) => {
        const key = String(payment.id)
        const copied = copiedKey === key
        return (
          <Flex align="center" gap={4} style={{ maxWidth: 320 }}>
            <span className="v2-code-chip" title={url || undefined}>
              {url || '—'}
            </span>
            {url ? (
              <Button
                type="text"
                size="small"
                icon={
                  copied ? (
                    <CheckOutlined style={{ color: 'var(--v2-primary)' }} />
                  ) : (
                    <CopyOutlined />
                  )
                }
                aria-label={copied ? '通知地址已复制' : '复制通知地址'}
                title={copied ? '已复制' : '复制通知地址'}
                onClick={() => void copyNotify(url, key)}
              />
            ) : null}
          </Flex>
        )
      },
    },
    {
      title: '状态',
      key: 'enable',
      width: 72,
      render: (_, payment) => (
        <Switch
          size="small"
          checked={Number(payment.enable) === 1}
          loading={pendingIds.has(String(payment.id))}
          onChange={() => void toggle(payment)}
        />
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 116,
      align: 'right',
      fixed: 'right',
      render: (_, payment) => (
        <RowTextActions
          items={[
            { key: 'edit', label: '编辑' },
            { key: 'delete', label: '删除', danger: true },
          ]}
          onAction={(key) => {
            if (key === 'edit') void openEdit(payment)
            if (key === 'delete') remove(payment)
          }}
        />
      ),
    },
  ]

  const fieldEntries = Object.entries(fields)

  return (
    <div>
      {error ? <div className="v2-alert v2-alert-danger">{error}</div> : null}

      <div className="v2-block">
        <div className="v2-block-toolbar">
          <Button type="primary" icon={<PlusOutlined />} onClick={() => void openCreate()}>
            添加支付方式
          </Button>
          <div className="v2-block-toolbar-right">
            {isMobile ? null : (
              <TableSettings
                columns={PAYMENT_CONFIG_COLUMN_OPTIONS}
                hiddenKeys={tablePrefs.hiddenKeys}
                density={tablePrefs.density}
                onToggleColumn={tablePrefs.toggleColumn}
                onDensityChange={tablePrefs.setDensity}
                onReset={tablePrefs.reset}
              />
            )}
            <RefreshButton loading={loading} onClick={() => void loadPayments()} />
          </div>
        </div>
        {loading && !payments.length ? (
          <TableSkeleton rows={5} />
        ) : isMobile ? (
          <MobileCardList busy={loading || isPending('sort')}>
            {payments.length ? (
              payments.map((payment, index) => {
                const key = String(payment.id)
                const copied = copiedKey === key
                const url = payment.notify_url
                return (
                  <div key={payment.id} className="v2-mobile-card">
                    <div className="v2-mobile-card-head">
                      <span className="v2-mobile-card-title" title={payment.name}>
                        {payment.name}
                      </span>
                      <Switch
                        size="small"
                        checked={Number(payment.enable) === 1}
                        loading={pendingIds.has(String(payment.id))}
                        onChange={() => void toggle(payment)}
                      />
                    </div>
                    <div className="v2-mobile-card-meta">
                      <span className="v2-id-text">#{payment.id}</span>
                      <StatusTag tone="neutral" dot={false} className="v2-mono">
                        {payment.payment}
                      </StatusTag>
                      <span>排序 {index + 1}</span>
                    </div>
                    <div className="v2-mobile-card-grid">
                      <div>
                        <span>固定手续费</span>
                        <strong>{formatMoney(payment.handling_fee_fixed)}</strong>
                      </div>
                      <div>
                        <span>百分比手续费</span>
                        <strong>
                          {payment.handling_fee_percent
                            ? `${payment.handling_fee_percent}%`
                            : '无百分比'}
                        </strong>
                      </div>
                      <div className="is-full">
                        <span>通知地址</span>
                        <Flex align="center" gap={4} style={{ minWidth: 0 }}>
                          <span className="v2-code-chip" title={url || undefined}>
                            {url || '—'}
                          </span>
                          {url ? (
                            <Button
                              type="text"
                              size="small"
                              icon={
                                copied ? (
                                  <CheckOutlined style={{ color: 'var(--v2-primary)' }} />
                                ) : (
                                  <CopyOutlined />
                                )
                              }
                              aria-label={copied ? '通知地址已复制' : '复制通知地址'}
                              title={copied ? '已复制' : '复制通知地址'}
                              onClick={() => void copyNotify(url, key)}
                            />
                          ) : null}
                        </Flex>
                      </div>
                    </div>
                    <div className="v2-mobile-card-foot">
                      <Flex align="center" gap={2}>
                        <Button
                          type="text"
                          size="small"
                          icon={<ArrowUpOutlined />}
                          aria-label="上移"
                          title="上移"
                          disabled={index === 0 || isPending('sort')}
                          onClick={() => movePayment(index, -1)}
                        />
                        <Button
                          type="text"
                          size="small"
                          icon={<ArrowDownOutlined />}
                          aria-label="下移"
                          title="下移"
                          disabled={index === payments.length - 1 || isPending('sort')}
                          onClick={() => movePayment(index, 1)}
                        />
                      </Flex>
                      <RowTextActions
                        items={[
                          { key: 'edit', label: '编辑' },
                          { key: 'delete', label: '删除', danger: true },
                        ]}
                        onAction={(key) => {
                          if (key === 'edit') void openEdit(payment)
                          if (key === 'delete') remove(payment)
                        }}
                      />
                    </div>
                  </div>
                )
              })
            ) : (
              <TableEmpty
                description="还没有支付方式，添加一个支付网关后用户才能完成购买"
                action={
                  <Button size="small" icon={<PlusOutlined />} onClick={() => void openCreate()}>
                    添加支付方式
                  </Button>
                }
              />
            )}
          </MobileCardList>
        ) : (
        <Table<Payment>
          size={tablePrefs.density === 'small' ? 'small' : 'middle'}
          rowKey="id"
          columns={tablePrefs.filterColumns(columns)}
          dataSource={payments}
          loading={loading}
          pagination={false}
          scroll={{ x: 960 }}
          locale={{
            emptyText: (
              <TableEmpty
                description="还没有支付方式，添加一个支付网关后用户才能完成购买"
                action={
                  <Button size="small" icon={<PlusOutlined />} onClick={() => void openCreate()}>
                    添加支付方式
                  </Button>
                }
              />
            ),
          }}
          onRow={(_, index) => ({
            draggable: true,
            onDragStart: (event) => {
              if (index === undefined) return
              setDragIndex(index)
              setOverIndex(index)
              event.dataTransfer.effectAllowed = 'move'
              event.dataTransfer.setData('text/plain', String(index))
            },
            onDragOver: (event) => {
              event.preventDefault()
              if (index !== undefined) setOverIndex(index)
            },
            onDrop: (event) => {
              event.preventDefault()
              if (index !== undefined) handleDrop(index)
            },
            onDragEnd: () => {
              setDragIndex(null)
              setOverIndex(null)
            },
            style:
              dragIndex !== null && overIndex === index && dragIndex !== index
                ? { background: 'var(--v2-primary-tint)' }
                : undefined,
          })}
        />
        )}
      </div>

      <Modal
        open={dialogOpen}
        onCancel={() => setDialogOpen(false)}
        onOk={() => void submit()}
        confirmLoading={saving}
        okText={editing ? '保存' : '添加'}
        cancelText="取消"
        width={560}
        destroyOnHidden
        title={editing ? '编辑支付方式' : '添加支付方式'}
      >
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          选择网关后，按该网关的定义填写配置。新建的支付方式默认停用，需要在列表中手动启用。
        </Typography.Paragraph>
        <Row gutter={12}>
          <Col span={24}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              显示名称
            </Typography.Text>
            <Input
              value={form.name}
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="用于前台显示"
              style={{ marginBottom: 12 }}
            />
          </Col>
          <Col span={24}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              图标 URL（选填）
            </Typography.Text>
            <Input
              value={form.icon}
              onChange={(event) => setForm((prev) => ({ ...prev, icon: event.target.value }))}
              placeholder="https://example.com/icon.svg"
              style={{ marginBottom: 12 }}
            />
          </Col>
          <Col span={24}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              自定义通知域名（选填）
            </Typography.Text>
            <Input
              value={form.notify_domain}
              onChange={(event) => setForm((prev) => ({ ...prev, notify_domain: event.target.value }))}
              placeholder="https://notify.example.com"
              style={{ marginBottom: 12 }}
            />
          </Col>
          <Col span={24}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              百分比手续费（%）
            </Typography.Text>
            <InputNumber
              style={{ width: '100%', marginBottom: 12 }}
              min={0.1}
              max={100}
              step={0.01}
              value={form.handling_fee_percent === '' ? null : Number(form.handling_fee_percent)}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, handling_fee_percent: value ?? '' }))
              }
              placeholder="0.1-100"
            />
          </Col>
          <Col span={24}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              固定手续费（元）
            </Typography.Text>
            <InputNumber
              style={{ width: '100%', marginBottom: 12 }}
              min={0}
              step={0.01}
              value={Number(form.handling_fee_fixed || 0)}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, handling_fee_fixed: value ?? 0 }))
              }
            />
          </Col>
          <Col span={24}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              支付接口
            </Typography.Text>
            <Select
              style={{ width: '100%', marginBottom: 12 }}
              value={form.payment || undefined}
              options={methodOptions}
              placeholder="选择网关"
              onChange={changeGateway}
            />
          </Col>
          {editing?.notify_url ? (
            <Col span={24}>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                通知地址
              </Typography.Text>
              <Typography.Paragraph copyable code style={{ fontSize: 12, marginBottom: 12 }}>
                {editing.notify_url}
              </Typography.Paragraph>
            </Col>
          ) : null}
        </Row>

        {form.payment.toLowerCase().includes('paytaro') ? (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 12 }}
            title="Paytaro 开通与支持"
            description={
              <span style={{ fontSize: 12 }}>
                客服 TG：@paytaro · 机器人：@paytarorobot · 官网：v3.paytaro.com
              </span>
            }
          />
        ) : null}

        <div style={{ borderTop: '1px solid var(--v2-border)', paddingTop: 12 }}>
          <Typography.Text strong>网关配置</Typography.Text>
          {formLoading ? (
            <Skeleton active paragraph={{ rows: 4 }} style={{ marginTop: 12 }} />
          ) : !fieldEntries.length ? (
            <Typography.Paragraph type="secondary" style={{ textAlign: 'center', border: '1px dashed var(--v2-border-strong)', borderRadius: 8, padding: 24, marginTop: 12 }}>
              选择支付接口后加载配置项
            </Typography.Paragraph>
          ) : (
            <Row gutter={12} style={{ marginTop: 12 }}>
              {fieldEntries.map(([key, field]) => {
                if (field.type === 'alert') {
                  return (
                    <Col key={key} span={24}>
                      <Alert
                        type="info"
                        style={{ marginBottom: 12 }}
                        description={
                          <div dangerouslySetInnerHTML={{ __html: field.content || '' }} />
                        }
                      />
                    </Col>
                  )
                }
                if (!isEditablePaymentField(field)) return null
                return (
                  <Col key={key} span={24}>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {field.label || key}
                    </Typography.Text>
                    <Input
                      value={values[key] ?? ''}
                      onChange={(event) =>
                        setValues((prev) => ({ ...prev, [key]: event.target.value }))
                      }
                      style={{ marginBottom: 4 }}
                    />
                    {field.description ? (
                      <Typography.Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 8 }}>
                        {field.description}
                      </Typography.Text>
                    ) : null}
                  </Col>
                )
              })}
            </Row>
          )}
        </div>
      </Modal>
    </div>
  )
}

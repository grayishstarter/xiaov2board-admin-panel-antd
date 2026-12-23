import { useCallback, useEffect, useState } from 'react'
import {
  App as AntdApp,
  Button,
  Form,
  Input,
  Modal,
  Select,
  Table,
  Typography,
  type TableColumnsType,
} from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import MobileCardList from '@/components/MobileCardList'
import RefreshButton from '@/components/RefreshButton'
import RowTextActions from '@/components/RowTextActions'
import StatusTag from '@/components/StatusTag'
import TableEmpty from '@/components/TableEmpty'
import TableSkeleton from '@/components/TableSkeleton'
import { dropRoute, fetchRoutes, saveRoute } from '@/api/nodes'
import { errorMessage } from '@/lib/http'
import type { ServerRoute } from '@/types/api'
import TableSettings from '@/components/TableSettings'
import { useTablePrefs, type TableColumnOption } from '@/hooks/useTablePrefs'
import { useIsMobile } from '@/hooks/useIsMobile'

const ACTION_OPTIONS = [
  { label: '禁止访问（域名目标）', value: 'block' },
  { label: '禁止访问（IP 目标）', value: 'block_ip' },
  { label: '禁止访问（端口目标）', value: 'block_port' },
  { label: '禁止访问（协议）', value: 'protocol' },
  { label: '指定 DNS 服务器解析', value: 'dns' },
  { label: '指定出站服务器（域名目标）', value: 'route' },
  { label: '指定出站服务器（IP 目标）', value: 'route_ip' },
  { label: '自定义默认出站', value: 'default_out' },
]

const ACTION_LABELS: Record<string, string> = Object.fromEntries(
  ACTION_OPTIONS.map((item) => [item.value, item.label]),
)

interface RouteFormValues {
  remarks: string
  action: string
  matchText?: string
  actionValue?: string
}

function needsActionValue(action: string) {
  return ['dns', 'route', 'route_ip', 'default_out'].includes(action)
}

function matchCount(route: ServerRoute) {
  return Array.isArray(route.match) ? route.match.length : route.match ? 1 : 0
}

const SERVER_ROUTES_COLUMN_OPTIONS: TableColumnOption[] = [
  { key: 'id', label: 'ID' },
  { key: 'remarks', label: '备注' },
  { key: 'matchCount', label: '匹配数量' },
  { key: 'action', label: '动作' },
]

export default function ServerRoutesPage() {
  const tablePrefs = useTablePrefs('server-routes', SERVER_ROUTES_COLUMN_OPTIONS)
  const isMobile = useIsMobile()
  const { message, modal } = AntdApp.useApp()
  const [form] = Form.useForm<RouteFormValues>()
  const action = Form.useWatch('action', form)

  const [routes, setRoutes] = useState<ServerRoute[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<ServerRoute | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async (force = false) => {
    setLoading(true)
    setError('')
    try {
      setRoutes(await fetchRoutes({ force }))
    } catch (err) {
      setError(errorMessage(err) || '路由规则加载失败')
      setRoutes([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    form.setFieldsValue({ remarks: '', action: 'block', matchText: '', actionValue: '' })
    setDialogOpen(true)
  }

  const openEdit = (route: ServerRoute) => {
    setEditing(route)
    form.setFieldsValue({
      remarks: route.remarks,
      action: route.action,
      matchText: Array.isArray(route.match) ? route.match.join('\n') : String(route.match || ''),
      actionValue: route.action_value || '',
    })
    setDialogOpen(true)
  }

  const submit = async (values: RouteFormValues) => {
    if (!values.remarks?.trim()) {
      message.error('请输入备注')
      return
    }
    const isDefaultOut = values.action === 'default_out'
    const match = isDefaultOut
      ? []
      : String(values.matchText || '')
          .split('\n')
          .map((item) => item.trim())
          .filter(Boolean)
    if (!isDefaultOut && !match.length) {
      message.error('请至少填写一条匹配值')
      return
    }
    setSaving(true)
    try {
      await saveRoute({
        ...(editing ? { id: editing.id } : {}),
        remarks: values.remarks.trim(),
        match,
        action: values.action,
        action_value: needsActionValue(values.action) ? String(values.actionValue || '').trim() || null : null,
      })
      message.success(editing ? '路由规则已保存' : '路由规则已创建')
      setDialogOpen(false)
      await load()
    } catch (err) {
      message.error(errorMessage(err) || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const remove = (route: ServerRoute) => {
    modal.confirm({
      title: '删除路由规则？',
      content: `将删除「${route.remarks}」。引用该规则的节点可能保留失效的 route_id，请先检查节点配置。`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await dropRoute(route.id)
          message.success('路由规则已删除')
          await load()
        } catch (err) {
          message.error(errorMessage(err) || '删除失败')
        }
      },
    })
  }

  const columns: TableColumnsType<ServerRoute> = [
    {
      title: 'ID',
      dataIndex: 'id',
      width: 72,
      render: (value: number) => <span className="v2-id-text">#{value}</span>,
    },
    { title: '备注', dataIndex: 'remarks' },
    {
      title: '匹配数量',
      key: 'matchCount',
      width: 96,
      render: (_, route) => <span className="v2-num-cell">{matchCount(route)}</span>,
    },
    {
      title: '动作',
      dataIndex: 'action',
      width: 230,
      render: (value: string) => (
        <StatusTag tone="neutral" dot={false}>
          {ACTION_LABELS[value] || value}
        </StatusTag>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 116,
      align: 'right',
      render: (_, route) => (
        <RowTextActions
          items={[
            { key: 'edit', label: '编辑' },
            { key: 'delete', label: '删除', danger: true },
          ]}
          onAction={(key) => {
            if (key === 'edit') openEdit(route)
            if (key === 'delete') remove(route)
          }}
        />
      ),
    },
  ]

  return (
    <div>
      <div className="v2-block">
        <div className="v2-block-toolbar">
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            创建路由
          </Button>
          <div className="v2-block-toolbar-right">
            {isMobile ? null : (
              <TableSettings
                columns={SERVER_ROUTES_COLUMN_OPTIONS}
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
        {error ? <div className="v2-alert v2-alert-danger v2-block-alert">{error}</div> : null}
        {loading && !routes.length ? (
          <TableSkeleton rows={5} />
        ) : isMobile ? (
          <MobileCardList busy={loading}>
            {routes.length ? (
              routes.map((route) => (
                <div key={route.id} className="v2-mobile-card">
                  <div className="v2-mobile-card-head">
                    <span className="v2-mobile-card-title">{route.remarks}</span>
                    <span className="v2-id-text">#{route.id}</span>
                  </div>
                  <div className="v2-mobile-card-meta">
                    <span>匹配 {matchCount(route)} 条</span>
                  </div>
                  <div className="v2-mobile-card-foot">
                    <StatusTag tone="neutral" dot={false}>
                      {ACTION_LABELS[route.action] || route.action}
                    </StatusTag>
                    <RowTextActions
                      items={[
                        { key: 'edit', label: '编辑' },
                        { key: 'delete', label: '删除', danger: true },
                      ]}
                      onAction={(key) => {
                        if (key === 'edit') openEdit(route)
                        if (key === 'delete') remove(route)
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <TableEmpty
                description="还没有路由规则，添加后节点可以在分流配置中引用"
                action={
                  <Button size="small" icon={<PlusOutlined />} onClick={openCreate}>
                    新建路由规则
                  </Button>
                }
              />
            )}
          </MobileCardList>
        ) : (
        <Table<ServerRoute>
          size={tablePrefs.density === 'small' ? 'small' : 'middle'}
          rowKey="id"
          columns={tablePrefs.filterColumns(columns)}
          dataSource={routes}
          loading={loading}
          pagination={false}
          scroll={{ x: 720 }}
          locale={{
            emptyText: (
              <TableEmpty
                description="还没有路由规则，添加后节点可以在分流配置中引用"
                action={
                  <Button size="small" icon={<PlusOutlined />} onClick={openCreate}>
                    新建路由规则
                  </Button>
                }
              />
            ),
          }}
        />
        )}
      </div>

      <Modal
        open={dialogOpen}
        onCancel={() => setDialogOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saving}
        okText={editing ? '保存' : '创建'}
        cancelText="取消"
        width={640}
        destroyOnHidden
        title={editing ? '编辑路由规则' : '添加路由规则'}
      >
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          匹配值与动作参数会原样写入节点路由配置，请按节点端支持的格式填写。
        </Typography.Paragraph>
        <Form<RouteFormValues> form={form} layout="vertical" requiredMark={false} onFinish={submit}>
          <Form.Item name="remarks" label="备注" rules={[{ required: true, message: '请输入备注' }]}>
            <Input placeholder="例如 屏蔽 BT" />
          </Form.Item>
          <Form.Item name="action" label="动作" rules={[{ required: true, message: '请选择动作' }]}>
            <Select options={ACTION_OPTIONS} />
          </Form.Item>
          <Form.Item
            name="matchText"
            label="匹配值"
            extra="每行一条规则；自定义默认出站时不需要匹配值。"
          >
            <Input.TextArea
              rows={5}
              disabled={action === 'default_out'}
              placeholder={
                action === 'default_out'
                  ? '默认出站不需要匹配值'
                  : 'example.com（关键字匹配）\ndomain:example.com（子域名匹配）\ngeosite:netflix（预定义域名列表）'
              }
              style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12 }}
            />
          </Form.Item>
          {needsActionValue(action || '') ? (
            <Form.Item
              name="actionValue"
              label="动作参数"
              extra={'DNS 动作填写 DNS 服务器地址；出站动作填写 Xray 出站配置 JSON，例如 {\"protocol\":\"freedom\"}'}
            >
              <Input.TextArea
                rows={5}
                placeholder={action === 'dns' ? '例如 1.1.1.1' : 'Xray 出站配置 JSON'}
                style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12 }}
              />
            </Form.Item>
          ) : null}
        </Form>
      </Modal>
    </div>
  )
}

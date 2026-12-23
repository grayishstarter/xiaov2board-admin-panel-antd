import { useCallback, useEffect, useState } from 'react'
import {
  App as AntdApp,
  Button,
  Form,
  Input,
  Modal,
  Table,
  Typography,
  type TableColumnsType,
} from 'antd'
import {
  ClusterOutlined,
  PlusOutlined,
  UserOutlined,
} from '@ant-design/icons'
import MobileCardList from '@/components/MobileCardList'
import RefreshButton from '@/components/RefreshButton'
import RowTextActions from '@/components/RowTextActions'
import TableEmpty from '@/components/TableEmpty'
import TableSkeleton from '@/components/TableSkeleton'
import { dropGroup, fetchGroups, saveGroup } from '@/api/nodes'
import { errorMessage } from '@/lib/http'
import { formatDate } from '@/lib/format'
import type { ServerGroup } from '@/types/api'
import TableSettings from '@/components/TableSettings'
import { useTablePrefs, type TableColumnOption } from '@/hooks/useTablePrefs'
import { useIsMobile } from '@/hooks/useIsMobile'

const SERVER_GROUPS_COLUMN_OPTIONS: TableColumnOption[] = [
  { key: 'id', label: '组 ID' },
  { key: 'name', label: '组名称' },
  { key: 'user_count', label: '用户数量' },
  { key: 'server_count', label: '节点数量' },
]

export default function ServerGroupsPage() {
  const tablePrefs = useTablePrefs('server-groups', SERVER_GROUPS_COLUMN_OPTIONS)
  const isMobile = useIsMobile()
  const { message, modal } = AntdApp.useApp()
  const [form] = Form.useForm<{ name: string }>()
  const [groups, setGroups] = useState<ServerGroup[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<ServerGroup | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async (force = false) => {
    setLoading(true)
    setError('')
    try {
      setGroups(await fetchGroups({ force }))
    } catch (err) {
      setError(errorMessage(err) || '权限组加载失败')
      setGroups([])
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
    setDialogOpen(true)
  }

  const openEdit = (group: ServerGroup) => {
    setEditing(group)
    form.setFieldsValue({ name: group.name })
    setDialogOpen(true)
  }

  const submit = async (values: { name: string }) => {
    if (!values.name?.trim()) {
      message.error('请输入组名')
      return
    }
    setSaving(true)
    try {
      await saveGroup({ ...(editing ? { id: editing.id } : {}), name: values.name.trim() })
      message.success(editing ? '权限组已保存' : '权限组已创建')
      setDialogOpen(false)
      await load()
    } catch (err) {
      message.error(errorMessage(err) || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const remove = (group: ServerGroup) => {
    modal.confirm({
      title: '删除权限组？',
      content: `将删除「${group.name}」。如果该组已被用户、订阅或节点使用，后端会拒绝删除。`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await dropGroup(group.id)
          message.success('权限组已删除')
          await load()
        } catch (err) {
          message.error(errorMessage(err) || '删除失败')
        }
      },
    })
  }

  const columns: TableColumnsType<ServerGroup> = [
    {
      title: '组 ID',
      dataIndex: 'id',
      width: 80,
      render: (value: number) => <span className="v2-id-text">#{value}</span>,
    },
    {
      title: '组名称',
      dataIndex: 'name',
      render: (value: string) => <Typography.Text strong>{value}</Typography.Text>,
    },
    {
      title: '用户数量',
      dataIndex: 'user_count',
      width: 108,
      render: (value?: number) => (
        <span
          className="v2-num-cell"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <UserOutlined /> {value ?? '—'}
        </span>
      ),
    },
    {
      title: '节点数量',
      dataIndex: 'server_count',
      width: 108,
      render: (value?: number) => (
        <span
          className="v2-num-cell"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <ClusterOutlined /> {value ?? '—'}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 116,
      align: 'right',
      render: (_, group) => (
        <RowTextActions
          items={[
            { key: 'edit', label: '编辑' },
            { key: 'delete', label: '删除', danger: true },
          ]}
          onAction={(key) => {
            if (key === 'edit') openEdit(group)
            if (key === 'delete') remove(group)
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
            添加权限组
          </Button>
          <div className="v2-block-toolbar-right">
            {isMobile ? null : (
              <TableSettings
                columns={SERVER_GROUPS_COLUMN_OPTIONS}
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
        {loading && !groups.length ? (
          <TableSkeleton rows={5} />
        ) : isMobile ? (
          <MobileCardList busy={loading}>
            {groups.length ? (
              groups.map((group) => (
                <div key={group.id} className="v2-mobile-card">
                  <div className="v2-mobile-card-head">
                    <span className="v2-mobile-card-title">{group.name}</span>
                    <span className="v2-id-text">#{group.id}</span>
                  </div>
                  <div className="v2-mobile-card-grid">
                    <div>
                      <span>用户数量</span>
                      <strong>
                        <UserOutlined /> {group.user_count ?? '—'}
                      </strong>
                    </div>
                    <div>
                      <span>节点数量</span>
                      <strong>
                        <ClusterOutlined /> {group.server_count ?? '—'}
                      </strong>
                    </div>
                  </div>
                  <div className="v2-mobile-card-foot">
                    <span className="v2-mobile-card-sub">
                      创建 {formatDate(group.created_at)}
                    </span>
                    <RowTextActions
                      items={[
                        { key: 'edit', label: '编辑' },
                        { key: 'delete', label: '删除', danger: true },
                      ]}
                      onAction={(key) => {
                        if (key === 'edit') openEdit(group)
                        if (key === 'delete') remove(group)
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <TableEmpty
                description="还没有权限组，先创建一个权限组，再把节点和订阅关联到它"
                action={
                  <Button size="small" icon={<PlusOutlined />} onClick={openCreate}>
                    新建权限组
                  </Button>
                }
              />
            )}
          </MobileCardList>
        ) : (
        <Table<ServerGroup>
          size={tablePrefs.density === 'small' ? 'small' : 'middle'}
          rowKey="id"
          columns={tablePrefs.filterColumns(columns)}
          dataSource={groups}
          loading={loading}
          pagination={false}
          scroll={{ x: 640 }}
          locale={{
            emptyText: (
              <TableEmpty
                description="还没有权限组，先创建一个权限组，再把节点和订阅关联到它"
                action={
                  <Button size="small" icon={<PlusOutlined />} onClick={openCreate}>
                    新建权限组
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
        title={editing ? '编辑权限组' : '添加权限组'}
        destroyOnHidden
      >
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          组名仅用于后台识别，建议使用简短、明确的名称。
        </Typography.Paragraph>
        <Form form={form} layout="vertical" requiredMark={false} onFinish={submit}>
          <Form.Item name="name" label="组名" rules={[{ required: true, message: '请输入组名' }]}>
            <Input placeholder="例如 标准" autoFocus />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

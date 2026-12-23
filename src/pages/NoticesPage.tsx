import { useCallback, useEffect, useState } from 'react'
import {
  App as AntdApp,
  Button,
  Flex,
  Form,
  Input,
  Modal,
  Select,
  Switch,
  Table,
  Tag,
  Typography,
  type TableColumnsType,
} from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { dropNotice, fetchNotices, saveNotice, toggleNotice } from '@/api/notices'
import MobileCardList from '@/components/MobileCardList'
import RefreshButton from '@/components/RefreshButton'
import RowTextActions from '@/components/RowTextActions'
import TableEmpty from '@/components/TableEmpty'
import TableSkeleton from '@/components/TableSkeleton'
import { errorMessage } from '@/lib/http'
import { formatDate } from '@/lib/format'
import { usePendingIds } from '@/hooks/usePendingIds'
import type { Notice } from '@/types/api'
import TableSettings from '@/components/TableSettings'
import { useTablePrefs, type TableColumnOption } from '@/hooks/useTablePrefs'
import { useIsMobile } from '@/hooks/useIsMobile'

interface NoticeFormValues {
  title: string
  content: string
  tags?: string[]
  img_url?: string
}

const NOTICES_COLUMN_OPTIONS: TableColumnOption[] = [
  { key: 'id', label: '#' },
  { key: 'show', label: '显示' },
  { key: 'title', label: '标题' },
  { key: 'tags', label: '标签' },
  { key: 'created_at', label: '创建时间' },
]

export default function NoticesPage() {
  const tablePrefs = useTablePrefs('notices', NOTICES_COLUMN_OPTIONS)
  const isMobile = useIsMobile()
  const { message, modal } = AntdApp.useApp()
  const [form] = Form.useForm<NoticeFormValues>()
  const [notices, setNotices] = useState<Notice[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const { pendingIds, isPending, setPending } = usePendingIds<string>()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Notice | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setNotices((await fetchNotices()) ?? [])
    } catch (err) {
      setError(errorMessage(err) || '公告加载失败')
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
    form.setFieldsValue({ title: '', content: '', tags: [], img_url: '' })
    setDialogOpen(true)
  }

  const openEdit = (notice: Notice) => {
    setEditing(notice)
    form.setFieldsValue({
      title: notice.title,
      content: notice.content,
      tags: Array.isArray(notice.tags) ? notice.tags : [],
      img_url: notice.img_url || '',
    })
    setDialogOpen(true)
  }

  const submit = async (values: NoticeFormValues) => {
    setSaving(true)
    try {
      await saveNotice({
        ...(editing ? { id: editing.id } : {}),
        title: values.title.trim(),
        content: values.content,
        tags: values.tags?.length ? values.tags : null,
        img_url: values.img_url?.trim() || null,
      })
      message.success(editing ? '公告已保存' : '公告已创建')
      setDialogOpen(false)
      await load()
    } catch (err) {
      message.error(errorMessage(err) || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const toggle = async (notice: Notice) => {
    const key = String(notice.id)
    if (isPending(key)) return
    setPending(key, true)
    try {
      await toggleNotice(notice.id)
      message.success(Number(notice.show) === 1 ? '公告已隐藏' : '公告已显示')
      await load()
    } catch (err) {
      message.error(errorMessage(err) || '操作失败')
    } finally {
      setPending(key, false)
    }
  }

  const remove = (notice: Notice) => {
    modal.confirm({
      title: '删除公告？',
      content: `将删除「${notice.title}」，操作不可撤销。`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await dropNotice(notice.id)
          message.success('公告已删除')
          await load()
        } catch (err) {
          message.error(errorMessage(err) || '删除失败')
        }
      },
    })
  }

  const columns: TableColumnsType<Notice> = [
    {
      title: '#',
      dataIndex: 'id',
      width: 60,
      render: (value: number) => <span className="v2-id-text">{value}</span>,
    },
    {
      title: '显示',
      key: 'show',
      width: 72,
      render: (_, notice) => (
        <Switch
          size="small"
          checked={Number(notice.show) === 1}
          loading={pendingIds.has(String(notice.id))}
          onChange={() => void toggle(notice)}
        />
      ),
    },
    {
      title: '标题',
      dataIndex: 'title',
      render: (value: string) => <Typography.Text strong>{value}</Typography.Text>,
    },
    {
      title: '标签',
      key: 'tags',
      width: 220,
      render: (_, notice) =>
        notice.tags?.length ? (
          <Flex gap={4} wrap>
            {notice.tags.map((tag) => (
              <Tag key={tag} style={{ marginInlineEnd: 0 }}>
                {tag}
              </Tag>
            ))}
          </Flex>
        ) : (
          <span className="v2-cell-sub" style={{ marginTop: 0 }}>—</span>
        ),
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      width: 160,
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
      render: (_, notice) => (
        <RowTextActions
          items={[
            { key: 'edit', label: '编辑' },
            { key: 'delete', label: '删除', danger: true },
          ]}
          onAction={(key) => {
            if (key === 'edit') openEdit(notice)
            if (key === 'delete') remove(notice)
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
            添加公告
          </Button>
          <div className="v2-block-toolbar-right">
            {isMobile ? null : (
              <TableSettings
                columns={NOTICES_COLUMN_OPTIONS}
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
        {loading && !notices.length ? (
          <TableSkeleton rows={5} />
        ) : isMobile ? (
          <MobileCardList busy={loading}>
            {notices.length ? (
              notices.map((notice) => (
                <div key={notice.id} className="v2-mobile-card">
                  <div className="v2-mobile-card-head">
                    <span className="v2-mobile-card-title" title={notice.title}>
                      {notice.title}
                    </span>
                    <Switch
                      size="small"
                      checked={Number(notice.show) === 1}
                      loading={pendingIds.has(String(notice.id))}
                      onChange={() => void toggle(notice)}
                    />
                  </div>
                  <div className="v2-mobile-card-meta">
                    <span className="v2-id-text">#{notice.id}</span>
                    <span>创建 {formatDate(notice.created_at)}</span>
                  </div>
                  {notice.tags?.length ? (
                    <div className="v2-mobile-card-tags">
                      {notice.tags.map((tag) => (
                        <Tag key={tag}>{tag}</Tag>
                      ))}
                    </div>
                  ) : null}
                  <div className="v2-mobile-card-foot">
                    <span className="v2-mobile-card-sub">
                      {Number(notice.show) === 1 ? '前台显示中' : '已隐藏'}
                    </span>
                    <RowTextActions
                      items={[
                        { key: 'edit', label: '编辑' },
                        { key: 'delete', label: '删除', danger: true },
                      ]}
                      onAction={(key) => {
                        if (key === 'edit') openEdit(notice)
                        if (key === 'delete') remove(notice)
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <TableEmpty
                description="还没有公告，发布第一条公告后用户登录前台即可看到"
                action={
                  <Button size="small" icon={<PlusOutlined />} onClick={openCreate}>
                    发布公告
                  </Button>
                }
              />
            )}
          </MobileCardList>
        ) : (
        <Table<Notice>
          size={tablePrefs.density === 'small' ? 'small' : 'middle'}
          rowKey="id"
          columns={tablePrefs.filterColumns(columns)}
          dataSource={notices}
          loading={loading}
          pagination={false}
          scroll={{ x: 760 }}
          locale={{
            emptyText: (
              <TableEmpty
                description="还没有公告，发布第一条公告后用户登录前台即可看到"
                action={
                  <Button size="small" icon={<PlusOutlined />} onClick={openCreate}>
                    发布公告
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
        width={680}
        destroyOnHidden
        title={editing ? '编辑公告' : '添加公告'}
      >
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          公告内容支持 HTML。新建公告默认隐藏，保存后可在此开启显示。
        </Typography.Paragraph>
        <Form<NoticeFormValues> form={form} layout="vertical" requiredMark={false} onFinish={submit}>
          <Form.Item name="title" label="标题" rules={[{ required: true, message: '请输入公告标题' }]}>
            <Input placeholder="请输入公告标题" />
          </Form.Item>
          <Form.Item name="content" label="内容" rules={[{ required: true, message: '请输入公告内容' }]}>
            <Input.TextArea rows={8} placeholder="请输入公告内容，支持 HTML" />
          </Form.Item>
          <Form.Item name="tags" label="标签">
            <Select mode="tags" placeholder="输入后回车添加标签" tokenSeparators={[',']} />
          </Form.Item>
          <Form.Item name="img_url" label="图片 URL（选填）">
            <Input placeholder="https://example.com/notice.png" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

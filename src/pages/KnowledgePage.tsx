import { useCallback, useEffect, useState } from 'react'
import {
  App as AntdApp,
  Button,
  Col,
  Flex,
  Grid,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Skeleton,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
  type TableColumnsType,
} from 'antd'
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  BoldOutlined,
  CodeOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  HolderOutlined,
  ItalicOutlined,
  LinkOutlined,
  OrderedListOutlined,
  PictureOutlined,
  PlusOutlined,
  StrikethroughOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons'
import {
  dropKnowledge,
  fetchKnowledgeCategories,
  fetchKnowledgeDetail,
  fetchKnowledgeList,
  saveKnowledge,
  sortKnowledge,
  toggleKnowledge,
} from '@/api/knowledge'
import { errorMessage } from '@/lib/http'
import { formatDate } from '@/lib/format'
import { renderMarkdown } from '@/lib/markdown'
import { usePendingIds } from '@/hooks/usePendingIds'
import MobileCardList from '@/components/MobileCardList'
import RefreshButton from '@/components/RefreshButton'
import RowTextActions from '@/components/RowTextActions'
import TableEmpty from '@/components/TableEmpty'
import TableSkeleton from '@/components/TableSkeleton'
import type { KnowledgeSummary } from '@/types/api'
import TableSettings from '@/components/TableSettings'
import { useTablePrefs, type TableColumnOption } from '@/hooks/useTablePrefs'
import { useIsMobile } from '@/hooks/useIsMobile'

const LANGUAGE_OPTIONS = [
  { label: '简体中文', value: 'zh-CN' },
  { label: '繁體中文', value: 'zh-TW' },
  { label: 'English', value: 'en-US' },
  { label: '日本語', value: 'ja-JP' },
  { label: 'Tiếng Việt', value: 'vi-VN' },
  { label: '한국어', value: 'ko-KR' },
]

interface KnowledgeForm {
  title: string
  category: string
  language: string
  body: string
}

const KNOWLEDGE_COLUMN_OPTIONS: TableColumnOption[] = [
  { key: 'sort', label: '排序' },
  { key: 'id', label: 'ID' },
  { key: 'show', label: '显示' },
  { key: 'title', label: '标题' },
  { key: 'category', label: '分类' },
  { key: 'updated_at', label: '更新时间' },
]

export default function KnowledgePage() {
  const tablePrefs = useTablePrefs('knowledge', KNOWLEDGE_COLUMN_OPTIONS)
  const isMobile = useIsMobile()
  const { message, modal } = AntdApp.useApp()
  const [form] = Form.useForm<KnowledgeForm>()
  const bodyValue = Form.useWatch('body', form) || ''
  const categoryValue = Form.useWatch('category', form) || ''

  const [articles, setArticles] = useState<KnowledgeSummary[]>([])
  const [categories, setCategories] = useState<Array<string | number>>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const { pendingIds, isPending, setPending } = usePendingIds<string>()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<KnowledgeSummary | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit')

  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)
  const screens = Grid.useBreakpoint()
  const isDesktop = screens.lg ?? window.innerWidth >= 992

  const loadList = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setArticles((await fetchKnowledgeList()) ?? [])
    } catch (err) {
      setError(errorMessage(err) || '知识库加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadCategories = useCallback(async () => {
    try {
      setCategories((await fetchKnowledgeCategories()) ?? [])
    } catch {
      setCategories([])
    }
  }, [])

  const refresh = useCallback(async () => {
    await Promise.all([loadList(), loadCategories()])
  }, [loadList, loadCategories])

  useEffect(() => {
    void loadList()
    void loadCategories()
  }, [loadList, loadCategories])

  const openCreate = () => {
    setEditing(null)
    setMobilePane('edit')
    setFullscreen(false)
    form.resetFields()
    form.setFieldsValue({ title: '', category: '', language: 'zh-CN', body: '' })
    setDialogOpen(true)
  }

  const openEdit = async (article: KnowledgeSummary) => {
    setEditing(article)
    setMobilePane('edit')
    setFullscreen(false)
    form.resetFields()
    form.setFieldsValue({
      title: article.title,
      category: String(article.category ?? ''),
      language: 'zh-CN',
      body: '',
    })
    setDialogOpen(true)
    setLoadingDetail(true)
    try {
      const detail = await fetchKnowledgeDetail(article.id)
      form.setFieldsValue({
        title: detail.title,
        category: String(detail.category ?? ''),
        language: detail.language || 'zh-CN',
        body: detail.body || '',
      })
    } catch (err) {
      message.error(errorMessage(err) || '文章详情加载失败')
    } finally {
      setLoadingDetail(false)
    }
  }

  const submit = async (values: KnowledgeForm) => {
    setSaving(true)
    try {
      await saveKnowledge({
        ...(editing ? { id: editing.id } : {}),
        title: values.title.trim(),
        category: values.category.trim(),
        language: values.language,
        body: values.body,
      })
      message.success(editing ? '文章已保存' : '文章已创建')
      setDialogOpen(false)
      await Promise.all([loadList(), loadCategories()])
    } catch (err) {
      message.error(errorMessage(err) || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const toggle = async (article: KnowledgeSummary) => {
    const key = String(article.id)
    if (isPending(key)) return
    setPending(key, true)
    try {
      await toggleKnowledge(article.id)
      message.success(Number(article.show) === 1 ? '文章已隐藏' : '文章已显示')
      await loadList()
    } catch (err) {
      message.error(errorMessage(err) || '操作失败')
    } finally {
      setPending(key, false)
    }
  }

  const remove = (article: KnowledgeSummary) => {
    modal.confirm({
      title: '删除文章？',
      content: `将删除「${article.title}」，操作不可撤销。`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await dropKnowledge(article.id)
          message.success('文章已删除')
          await loadList()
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
      await sortKnowledge(ids)
      message.success('排序已保存')
      await loadList()
    } catch (err) {
      message.error(errorMessage(err) || '排序保存失败')
    } finally {
      setPending('sort', false)
    }
  }

  const handleDrop = (target: number) => {
    if (dragIndex === null || dragIndex === target) {
      setDragIndex(null)
      setOverIndex(null)
      return
    }
    const list = [...articles]
    const [moved] = list.splice(dragIndex, 1)
    list.splice(target, 0, moved)
    setDragIndex(null)
    setOverIndex(null)
    void reorder(list.map((item) => Number(item.id)))
  }

  const moveArticle = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= articles.length) return
    const list = [...articles]
    const [moved] = list.splice(index, 1)
    list.splice(target, 0, moved)
    void reorder(list.map((item) => Number(item.id)))
  }

  // ===== 编辑器工具栏 =====
  const setBody = (next: string) => {
    form.setFieldValue('body', next)
  }

  const insertSyntax = (before: string, after: string, placeholder: string) => {
    const element = document.getElementById('knowledge-body') as HTMLTextAreaElement | null
    const current = String(form.getFieldValue('body') || '')
    const start = element?.selectionStart ?? current.length
    const end = element?.selectionEnd ?? current.length
    const selected = current.slice(start, end) || placeholder
    const next = `${current.slice(0, start)}${before}${selected}${after}${current.slice(end)}`
    setBody(next)
    window.setTimeout(() => {
      element?.focus()
      const cursor = start + before.length + selected.length + after.length
      element?.setSelectionRange(cursor, cursor)
    }, 0)
  }

  const insertBlock = (text: string) => {
    const element = document.getElementById('knowledge-body') as HTMLTextAreaElement | null
    const current = String(form.getFieldValue('body') || '')
    const start = element?.selectionStart ?? current.length
    const next = `${current.slice(0, start)}${text}${current.slice(start)}`
    setBody(next)
    window.setTimeout(() => {
      element?.focus()
      const cursor = start + text.length
      element?.setSelectionRange(cursor, cursor)
    }, 0)
  }

  const categoryOptions = [...new Set(categories.map((category) => String(category)))]

  const toolbarItems: Array<{ title: string; icon: React.ReactNode; action: () => void }> = [
    { title: '粗体', icon: <BoldOutlined />, action: () => insertSyntax('**', '**', '粗体') },
    { title: '斜体', icon: <ItalicOutlined />, action: () => insertSyntax('*', '*', '斜体') },
    { title: '一级标题', icon: <span style={{ fontSize: 11, fontWeight: 700 }}>H1</span>, action: () => insertSyntax('# ', '', '一级标题') },
    { title: '二级标题', icon: <span style={{ fontSize: 11, fontWeight: 700 }}>H2</span>, action: () => insertSyntax('## ', '', '标题') },
    { title: '三级标题', icon: <span style={{ fontSize: 11, fontWeight: 700 }}>H3</span>, action: () => insertSyntax('### ', '', '三级标题') },
    { title: '引用', icon: <span style={{ fontSize: 13 }}>❝</span>, action: () => insertSyntax('> ', '', '引用内容') },
    { title: '无序列表', icon: <UnorderedListOutlined />, action: () => insertSyntax('- ', '', '列表项') },
    { title: '有序列表', icon: <OrderedListOutlined />, action: () => insertSyntax('1. ', '', '列表项') },
    { title: '行内代码', icon: <CodeOutlined />, action: () => insertSyntax('`', '`', '代码') },
    { title: '链接', icon: <LinkOutlined />, action: () => insertSyntax('[', '](https://)', '链接文字') },
    { title: '图片', icon: <PictureOutlined />, action: () => insertSyntax('![', '](https://)', '图片描述') },
    { title: '删除线', icon: <StrikethroughOutlined />, action: () => insertSyntax('~~', '~~', '删除线') },
    { title: '分割线', icon: <span style={{ fontSize: 12 }}>—</span>, action: () => insertBlock('\n\n---\n\n') },
    { title: '代码块', icon: <span style={{ fontFamily: 'monospace', fontSize: 11, fontWeight: 600 }}>{'```'}</span>, action: () => insertBlock('\n\n```\n\n```\n\n') },
    { title: '表格', icon: <span style={{ fontSize: 12 }}>▦</span>, action: () => insertBlock('\n| 列 1 | 列 2 |\n| --- | --- |\n| 内容 | 内容 |\n') },
  ]

  const columns: TableColumnsType<KnowledgeSummary> = [
    {
      title: '排序',
      key: 'sort',
      width: 90,
      render: (_, _article, index) => (
        <span
          draggable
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
          title="拖动调整排序"
          style={{ cursor: 'grab', color: 'var(--v2-text-tertiary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <HolderOutlined />
          <span style={{ fontSize: 12 }}>{index + 1}</span>
        </span>
      ),
    },
    {
      title: 'ID',
      dataIndex: 'id',
      width: 68,
      render: (value: number) => <span className="v2-id-text">{value}</span>,
    },
    {
      title: '显示',
      key: 'show',
      width: 72,
      render: (_, article) => (
        <Switch
          size="small"
          checked={Number(article.show) === 1}
          loading={pendingIds.has(String(article.id))}
          onChange={() => void toggle(article)}
        />
      ),
    },
    {
      title: '标题',
      dataIndex: 'title',
      render: (value: string) => <Typography.Text strong>{value}</Typography.Text>,
    },
    {
      title: '分类',
      dataIndex: 'category',
      width: 140,
      render: (value: string | number) => (
        <Tag style={{ marginInlineEnd: 0 }}>{value}</Tag>
      ),
    },
    {
      title: '更新时间',
      dataIndex: 'updated_at',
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
      fixed: 'right',
      render: (_, article) => (
        <RowTextActions
          items={[
            { key: 'edit', label: '编辑' },
            { key: 'delete', label: '删除', danger: true },
          ]}
          onAction={(key) => {
            if (key === 'edit') void openEdit(article)
            if (key === 'delete') remove(article)
          }}
        />
      ),
    },
  ]

  const previewHtml = renderMarkdown(bodyValue)

  return (
    <div>
      {error ? <div className="v2-alert v2-alert-danger">{error}</div> : null}

      <div className="v2-block">
        <div className="v2-block-toolbar">
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新增文章
          </Button>
          <div className="v2-block-toolbar-right">
          {isMobile ? null : (
            <TableSettings
              columns={KNOWLEDGE_COLUMN_OPTIONS}
              hiddenKeys={tablePrefs.hiddenKeys}
              density={tablePrefs.density}
              onToggleColumn={tablePrefs.toggleColumn}
              onDensityChange={tablePrefs.setDensity}
              onReset={tablePrefs.reset}
            />
          )}
            <RefreshButton loading={loading} onClick={() => void refresh()} />
          </div>
        </div>
        {loading && !articles.length ? (
          <TableSkeleton rows={6} />
        ) : isMobile ? (
          <MobileCardList busy={loading || isPending('sort')}>
            {articles.length ? (
              articles.map((article, index) => (
                <div key={article.id} className="v2-mobile-card">
                  <div className="v2-mobile-card-head">
                    <button
                      type="button"
                      className="v2-subject-link v2-mobile-card-title"
                      title={article.title}
                      onClick={() => void openEdit(article)}
                    >
                      {article.title}
                    </button>
                    <Switch
                      size="small"
                      checked={Number(article.show) === 1}
                      loading={pendingIds.has(String(article.id))}
                      onChange={() => void toggle(article)}
                    />
                  </div>
                  <div className="v2-mobile-card-meta">
                    <span className="v2-id-text">#{article.id}</span>
                    <Tag style={{ marginInlineEnd: 0 }}>{article.category}</Tag>
                    <span>排序 {index + 1}</span>
                  </div>
                  <div className="v2-mobile-card-grid">
                    <div>
                      <span>更新时间</span>
                      <strong style={{ fontSize: 12, fontWeight: 500 }}>
                        {formatDate(article.updated_at)}
                      </strong>
                    </div>
                    <div>
                      <span>显示状态</span>
                      <strong>{Number(article.show) === 1 ? '前台可见' : '已隐藏'}</strong>
                    </div>
                  </div>
                  <div className="v2-mobile-card-foot">
                    <Flex align="center" gap={4}>
                      <Button
                        type="text"
                        size="small"
                        icon={<ArrowUpOutlined />}
                        aria-label={`上移 ${article.title}`}
                        disabled={index === 0 || isPending('sort')}
                        onClick={() => moveArticle(index, -1)}
                      />
                      <Button
                        type="text"
                        size="small"
                        icon={<ArrowDownOutlined />}
                        aria-label={`下移 ${article.title}`}
                        disabled={index === articles.length - 1 || isPending('sort')}
                        onClick={() => moveArticle(index, 1)}
                      />
                    </Flex>
                    <RowTextActions
                      items={[
                        { key: 'edit', label: '编辑' },
                        { key: 'delete', label: '删除', danger: true },
                      ]}
                      onAction={(key) => {
                        if (key === 'edit') void openEdit(article)
                        if (key === 'delete') remove(article)
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <TableEmpty
                description="知识库还是空的，新增一篇文章后用户即可在前台帮助中心查看"
                action={
                  <Button size="small" icon={<PlusOutlined />} onClick={openCreate}>
                    新增文章
                  </Button>
                }
              />
            )}
          </MobileCardList>
        ) : (
        <Table<KnowledgeSummary>
          size={tablePrefs.density === 'small' ? 'small' : 'middle'}
          rowKey="id"
          columns={tablePrefs.filterColumns(columns)}
          dataSource={articles}
          loading={loading}
          scroll={{ x: 900 }}
          pagination={false}
          locale={{
            emptyText: <TableEmpty description="知识库还是空的，新增一篇文章后用户即可在前台帮助中心查看" />,
          }}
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
              dragIndex !== null &&
              overIndex === index &&
              dragIndex !== index
                ? { background: 'var(--v2-primary-tint)' }
                : undefined,
          })}
        />
        )}
      </div>

      <Modal
        open={dialogOpen}
        onCancel={() => setDialogOpen(false)}
        footer={null}
        width={fullscreen ? '98vw' : 1120}
        style={fullscreen ? { top: 8, maxWidth: '98vw' } : { top: 24 }}
        destroyOnHidden
        title={
          <Flex justify="space-between" align="center" style={{ paddingInlineEnd: 32 }}>
            <span>{editing ? '编辑文章' : '新增文章'}</span>
            <Button
              type="text"
              size="small"
              icon={fullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
              onClick={() => setFullscreen((value) => !value)}
            >
              {fullscreen ? '退出全屏' : '全屏'}
            </Button>
          </Flex>
        }
      >
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          内容支持 HTML / Markdown 文本，具体渲染方式由前台主题决定。
        </Typography.Paragraph>
        <Form<KnowledgeForm>
          form={form}
          layout="vertical"
          requiredMark={false}
          onFinish={(values) => void submit(values)}
          style={{ height: fullscreen ? 'calc(98vh - 120px)' : 'calc(92vh - 160px)', display: 'flex', flexDirection: 'column', minHeight: 0 }}
        >
          <Row gutter={12}>
            <Col xs={24} md={8}>
              <Form.Item name="title" label="标题" rules={[{ required: true, message: '请输入知识标题' }]}>
                <Input placeholder="请输入知识标题" />
              </Form.Item>
            </Col>
            <Col xs={24} md={10}>
              <Form.Item
                name="category"
                label="分类"
                rules={[{ required: true, message: '请输入分类' }]}
                extra={
                  categoryOptions.length ? (
                    <Flex wrap gap={6} align="center" style={{ marginTop: 4 }}>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        已有分类：
                      </Typography.Text>
                      {categoryOptions.map((category) => (
                        <Button
                          key={category}
                          size="small"
                          type={categoryValue === category ? 'primary' : 'default'}
                          onClick={() => form.setFieldValue('category', category)}
                        >
                          {category}
                        </Button>
                      ))}
                    </Flex>
                  ) : undefined
                }
              >
                <Input placeholder="输入分类，自动归集" />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item name="language" label="语言" rules={[{ required: true }]}>
                <Select options={LANGUAGE_OPTIONS} />
              </Form.Item>
            </Col>
          </Row>

          {loadingDetail ? (
            <div style={{ flex: 1, display: 'grid', placeItems: 'center' }}>
              <Skeleton active paragraph={{ rows: 6 }} style={{ width: '100%' }} />
            </div>
          ) : (
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              <Flex justify="space-between" align="center" style={{ marginBottom: 6 }}>
                <Typography.Text strong>内容</Typography.Text>
                <Flex align="center" gap={8}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    支持 HTML / Markdown · {bodyValue.length} 字
                  </Typography.Text>
                  {!isDesktop ? <Flex style={{ background: 'var(--v2-fill-hover)', borderRadius: 6, padding: 2 }}>
                    <Button
                      size="small"
                      type={mobilePane === 'edit' ? 'default' : 'text'}
                      onClick={() => setMobilePane('edit')}
                    >
                      编辑
                    </Button>
                    <Button
                      size="small"
                      type={mobilePane === 'preview' ? 'default' : 'text'}
                      onClick={() => setMobilePane('preview')}
                    >
                      预览
                    </Button>
                  </Flex> : null}
                </Flex>
              </Flex>

              <Row gutter={12} style={{ flex: 1, minHeight: 0 }}>
                <Col
                  xs={24}
                  lg={11}
                  style={{
                    display: mobilePane === 'edit' || isDesktop ? 'block' : 'none',
                    height: '100%',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                    <Flex wrap gap={2} style={{ background: 'var(--v2-fill-hover)', borderRadius: '8px 8px 0 0', padding: 4 }}>
                      {toolbarItems.map((item) => (
                        <Tooltip key={item.title} title={item.title}>
                          <Button
                            type="text"
                            size="small"
                            icon={item.icon}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={item.action}
                            aria-label={item.title}
                          />
                        </Tooltip>
                      ))}
                    </Flex>
                    <Form.Item
                      name="body"
                      noStyle
                      rules={[{ required: true, message: '请输入内容' }]}
                    >
                      <Input.TextArea
                        id="knowledge-body"
                        rows={16}
                        placeholder="请输入文章内容，支持 HTML / Markdown"
                        style={{
                          flex: 1,
                          resize: 'none',
                          borderRadius: '0 0 8px 8px',
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                          fontSize: 13,
                          lineHeight: 1.6,
                          minHeight: 260,
                        }}
                      />
                    </Form.Item>
                  </div>
                </Col>
                <Col
                  xs={24}
                  lg={13}
                  style={{
                    display: mobilePane === 'preview' || isDesktop ? 'block' : 'none',
                    height: '100%',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      minHeight: 280,
                      border: '1px solid var(--v2-border-strong)',
                      borderRadius: 10,
                      display: 'flex',
                      flexDirection: 'column',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        padding: '6px 12px',
                        borderBottom: '1px solid var(--v2-border)',
                        background: 'var(--v2-fill-hover)',
                        fontSize: 12,
                        display: 'flex',
                        justifyContent: 'space-between',
                      }}
                    >
                      <Typography.Text type="secondary">渲染对照</Typography.Text>
                      <Typography.Text type="secondary">{bodyValue.length} 字</Typography.Text>
                    </div>
                    <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
                      {bodyValue.trim() ? (
                        <div className="markdown-preview" dangerouslySetInnerHTML={{ __html: previewHtml }} />
                      ) : (
                        <Typography.Text type="secondary" style={{ display: 'block', textAlign: 'center', paddingBlock: 40 }}>
                          预览会显示在这里
                        </Typography.Text>
                      )}
                    </div>
                  </div>
                </Col>
              </Row>
            </div>
          )}

          <Flex justify="flex-end" gap={8} style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--v2-border)' }}>
            <Button onClick={() => setDialogOpen(false)}>取消</Button>
            <Button type="primary" htmlType="submit" loading={saving} disabled={loadingDetail}>
              {editing ? '保存文章' : '创建文章'}
            </Button>
          </Flex>
        </Form>
      </Modal>
    </div>
  )
}

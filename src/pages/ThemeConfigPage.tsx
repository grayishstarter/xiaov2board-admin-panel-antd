import { useCallback, useEffect, useState } from 'react'
import {
  App as AntdApp,
  Button,
  Empty,
  Flex,
  Form,
  Input,
  Modal,
  Select,
  Skeleton,
  Typography,
} from 'antd'
import {
  SaveOutlined,
  SettingOutlined,
} from '@ant-design/icons'
import { fetchThemeConfig, fetchThemes, saveThemeConfig } from '@/api/themes'
import { saveSystemConfig } from '@/api/settings'
import { errorMessage } from '@/lib/http'
import type { ThemeConfigField, ThemeInfo } from '@/types/api'

interface ThemeEntry extends ThemeInfo {
  dirname: string
}

export default function ThemeConfigPage() {
  const { message, modal } = AntdApp.useApp()
  const [form] = Form.useForm<Record<string, unknown>>()

  const [themes, setThemes] = useState<Record<string, ThemeInfo>>({})
  const [active, setActive] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsTheme, setSettingsTheme] = useState<ThemeEntry | null>(null)
  const [configLoading, setConfigLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [configFields, setConfigFields] = useState<ThemeConfigField[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchThemes()
      setThemes(data?.themes ?? {})
      setActive(data?.active ?? '')
    } catch (err) {
      setError(errorMessage(err) || '主题加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const themeList: ThemeEntry[] = Object.entries(themes).map(([dirname, theme]) => ({
    ...theme,
    dirname,
  }))

  const openSettings = async (theme: ThemeEntry) => {
    setSettingsTheme(theme)
    setSettingsOpen(true)
    setConfigLoading(true)
    setConfigFields(theme.configs || [])
    form.resetFields()
    try {
      const config = await fetchThemeConfig(theme.dirname)
      const values: Record<string, unknown> = {}
      for (const field of theme.configs || []) {
        values[field.field_name] = config[field.field_name] ?? field.default_value ?? ''
      }
      form.setFieldsValue(values)
    } catch (err) {
      message.error(errorMessage(err) || '主题配置加载失败')
    } finally {
      setConfigLoading(false)
    }
  }

  const saveSettings = async (values: Record<string, unknown>) => {
    if (!settingsTheme) return
    setSaving(true)
    try {
      await saveThemeConfig({ name: settingsTheme.dirname, config: values })
      message.success('主题配置已保存')
      setSettingsOpen(false)
    } catch (err) {
      message.error(errorMessage(err) || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const confirmActivate = (theme: ThemeEntry) => {
    modal.confirm({
      title: '激活前台主题？',
      content: `将把前台主题切换为「${theme.name}」。用户端会立即使用该主题，管理员后台不受影响。`,
      okText: '确认激活',
      cancelText: '取消',
      onOk: async () => {
        await saveSystemConfig({ frontend_theme: theme.dirname })
        message.success(`已激活主题：${theme.name}`)
        await load()
      },
    })
  }

  const currentTheme = themes[active]

  return (
    <div>
      <div className="v2-alert v2-alert-warning">
        <p>
          如果你采用前后分离的方式部署 V2board，那么主题配置将不会生效。了解
          <a
            href="https://docs.v2board.com/use/advanced.html#前端分离"
            target="_blank"
            rel="noreferrer"
          >
            前后分离
          </a>
        </p>
      </div>

      {error ? <div className="v2-alert v2-alert-danger">{error}</div> : null}

      {loading && !themeList.length ? (
        <div className="v2-block">
          <div className="v2-block-content">
            <Skeleton active paragraph={{ rows: 6 }} />
          </div>
        </div>
      ) : !themeList.length ? (
        <div className="v2-block">
          <div className="v2-block-content" style={{ paddingBottom: 20 }}>
            <Empty description="未发现前台主题" />
          </div>
        </div>
      ) : (
        themeList.map((theme) => (
          <div key={theme.dirname} className="v2-theme-banner">
            <div>
              <h3 className="v2-theme-banner-title">{theme.name}</h3>
              <p className="v2-theme-banner-desc">{theme.description || '前台主题'}</p>
              {theme.version ? (
                <p className="v2-theme-banner-desc">版本 {theme.version}</p>
              ) : null}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <Button
                className="v2-theme-pill"
                disabled={theme.dirname === active}
                onClick={() => confirmActivate(theme)}
              >
                {theme.dirname === active ? '当前主题' : '激活主题'}
              </Button>
              <Button
                className="v2-theme-pill"
                onClick={() => void openSettings(theme)}
              >
                <SettingOutlined /> 主题设置
              </Button>
            </div>
          </div>
        ))
      )}

      <p style={{ color: 'var(--v2-text-tertiary)', fontSize: 12 }}>
        当前生效主题：{currentTheme?.name || active || '—'}。切换主题只修改 frontend_theme 配置，不会影响管理后台。
      </p>

      <Modal
        open={settingsOpen}
        onCancel={() => setSettingsOpen(false)}
        footer={null}
        width={620}
        destroyOnHidden
        title={`主题设置 · ${settingsTheme?.name || ''}`}
      >
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          这些参数仅作用于前台主题，保存后写入主题配置文件。
        </Typography.Paragraph>
        {configLoading ? (
          <Skeleton active paragraph={{ rows: 6 }} />
        ) : (
          <Form<Record<string, unknown>>
            form={form}
            layout="vertical"
            requiredMark={false}
            onFinish={(values) => void saveSettings(values)}
          >
            {!configFields.length ? (
              <Typography.Paragraph type="secondary" style={{ textAlign: 'center', border: '1px dashed var(--v2-border-strong)', borderRadius: 8, padding: 24 }}>
                该主题没有可配置项
              </Typography.Paragraph>
            ) : (
              configFields.map((field) => (
                <Form.Item key={field.field_name} name={field.field_name} label={field.label}>
                  {field.field_type === 'select' ? (
                    <Select
                      options={Object.entries(field.select_options || {}).map(([value, label]) => ({
                        label: String(label),
                        value,
                      }))}
                    />
                  ) : field.field_type === 'textarea' ? (
                    <Input.TextArea rows={4} placeholder={field.placeholder} />
                  ) : (
                    <Input placeholder={field.placeholder} />
                  )}
                </Form.Item>
              ))
            )}
            <Flex justify="flex-end" gap={8} style={{ marginTop: 16 }}>
              <Button onClick={() => setSettingsOpen(false)}>取消</Button>
              <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={saving}>
                保存主题配置
              </Button>
            </Flex>
          </Form>
        )}
      </Modal>
    </div>
  )
}

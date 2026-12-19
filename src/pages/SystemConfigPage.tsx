import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { App as AntdApp, Button, Form, Skeleton, Tabs, Typography } from 'antd'
import { ReloadOutlined, SaveOutlined } from '@ant-design/icons'
import {
  fetchEmailTemplates,
  fetchSystemConfig,
  saveSystemConfig,
  setTelegramWebhook,
  testSendMail,
} from '@/api/settings'
import { fetchPlans } from '@/api/plans'
import { errorMessage } from '@/lib/http'
import {
  FIELD_TAB,
  TABS,
  buildPayload,
  hydrateForm,
  type TabKey,
} from '@/lib/system-config'
import { SiteTab, SafeTab } from '@/components/settings/SystemConfigSiteTabs'
import {
  SubscribeTab,
  DepositTab,
  TicketTab,
} from '@/components/settings/SystemConfigBillingTabs'
import {
  InviteTab,
  FrontendTab,
} from '@/components/settings/SystemConfigInviteTabs'
import {
  ServerTab,
  EmailTab,
  TelegramTab,
  AppTab,
} from '@/components/settings/SystemConfigIntegrationTabs'
import type { Plan, SystemConfig } from '@/types/api'

export default function SystemConfigPage() {
  const { message, modal } = AntdApp.useApp()
  const [form] = Form.useForm<Record<string, any>>()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTabParam = searchParams.get('tab')
  const initialTab: TabKey = TABS.some((item) => item.key === initialTabParam)
    ? (initialTabParam as TabKey)
    : 'site'

  const [tab, setTab] = useState<TabKey>(initialTab)
  const [dirtyTabs, setDirtyTabs] = useState<Set<TabKey>>(new Set())
  const [config, setConfig] = useState<SystemConfig | null>(null)
  const [plans, setPlans] = useState<Plan[]>([])
  const [emailTemplates, setEmailTemplates] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [testing, setTesting] = useState(false)
  const [webhookLoading, setWebhookLoading] = useState(false)
  const [initialSecurePath, setInitialSecurePath] = useState('')
  const [hydrating, setHydrating] = useState(false)

  const loadConfig = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchSystemConfig()
      setConfig(data)
      const hydrated = hydrateForm(data)
      setHydrating(true)
      form.resetFields()
      form.setFieldsValue(hydrated)
      setInitialSecurePath(String(hydrated.secure_path || ''))
      setDirtyTabs(new Set())
      window.setTimeout(() => setHydrating(false), 0)
    } catch (err) {
      setError(errorMessage(err) || '系统配置加载失败')
    } finally {
      setLoading(false)
    }
  }, [form])

  const loadEmailTemplates = useCallback(async () => {
    try {
      setEmailTemplates((await fetchEmailTemplates()) ?? [])
    } catch {
      setEmailTemplates([])
    }
  }, [])

  useEffect(() => {
    void loadConfig()
    void loadEmailTemplates()
    void fetchPlans().then(setPlans).catch(() => setPlans([]))
  }, [loadConfig, loadEmailTemplates])

  useEffect(() => {
    if (!dirtyTabs.size) return
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirtyTabs.size])

  const markDirty = useCallback(
    (tabs: TabKey[]) => {
      if (hydrating) return
      setDirtyTabs((prev) => {
        if (tabs.every((item) => prev.has(item))) return prev
        const next = new Set(prev)
        for (const item of tabs) next.add(item)
        return next
      })
    },
    [hydrating],
  )

  const saveCurrent = async () => {
    const tabsToSave: TabKey[] = dirtyTabs.size ? [...dirtyTabs] : [tab]
    const values = form.getFieldsValue(true) as Record<string, any>
    const pathChanged =
      tabsToSave.includes('safe') && String(values.secure_path || '') !== initialSecurePath
    const payload = Object.assign({}, ...tabsToSave.map((key) => buildPayload(key, values)))
    setSaving(true)
    try {
      await saveSystemConfig(payload)
      setDirtyTabs(new Set())
      if (pathChanged) {
        setInitialSecurePath(String(values.secure_path || ''))
        modal.info({
          title: '配置已保存，后台路径已变更',
          content: '请重新执行 npm run sync:config 并重新部署新主题，然后使用新地址登录。',
          okText: '知道了',
        })
      } else {
        message.success('保存成功')
        await loadConfig()
      }
    } catch (err) {
      message.error(errorMessage(err) || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const reload = () => {
    if (dirtyTabs.size) {
      modal.confirm({
        title: '有未保存的修改',
        content: '重新加载会丢弃这些修改，确定继续吗？',
        okText: '重新加载',
        cancelText: '取消',
        onOk: async () => {
          await loadConfig()
        },
      })
      return
    }
    void loadConfig()
  }

  const sendTestMail = async () => {
    setTesting(true)
    try {
      await testSendMail()
      message.success('发送成功')
    } catch (err) {
      message.error(errorMessage(err) || '发送失败')
    } finally {
      setTesting(false)
    }
  }

  const setWebhook = async () => {
    const token = String(form.getFieldValue('telegram_bot_token') || '')
    if (!token) {
      message.error('请先填写 Bot Token')
      return
    }
    setWebhookLoading(true)
    try {
      await setTelegramWebhook(token)
      message.success('Webhook 已设置')
    } catch (err) {
      message.error(errorMessage(err) || '设置失败')
    } finally {
      setWebhookLoading(false)
    }
  }

  const renderTabContent = (key: TabKey) => {
    switch (key) {
      case 'site':
        return <SiteTab plans={plans} />
      case 'safe':
        return <SafeTab />
      case 'subscribe':
        return <SubscribeTab />
      case 'deposit':
        return <DepositTab onDirty={() => markDirty(['deposit'])} />
      case 'ticket':
        return <TicketTab />
      case 'invite':
        return <InviteTab />
      case 'frontend':
        return <FrontendTab />
      case 'server':
        return <ServerTab />
      case 'email':
        return (
          <EmailTab
            emailTemplates={emailTemplates}
            testing={testing}
            onTest={() => void sendTestMail()}
          />
        )
      case 'telegram':
        return (
          <TelegramTab
            webhookLoading={webhookLoading}
            onWebhook={() => void setWebhook()}
          />
        )
      case 'app':
        return <AppTab />
    }
  }

  const tabs = TABS.map((item) => ({
    key: item.key,
    label: (
      <span>
        {item.label}
        {dirtyTabs.has(item.key) ? (
          <span
            style={{
              display: 'inline-block',
              width: 6,
              height: 6,
              marginLeft: 6,
              borderRadius: '50%',
              background: '#faad14',
              verticalAlign: 'middle',
            }}
          />
        ) : null}
      </span>
    ),
    children: <div>{renderTabContent(item.key)}</div>,
  }))

  return (
    <div>
      {error ? <div className="v2-alert v2-alert-danger">{error}</div> : null}

      {loading && !config ? (
        <div className="v2-block">
          <div className="v2-block-content">
            <Skeleton active paragraph={{ rows: 8 }} />
          </div>
        </div>
      ) : (
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          onValuesChange={(changed: Record<string, unknown>) => {
            const tabsToMark = new Set<TabKey>()
            for (const key of Object.keys(changed)) {
              const target = FIELD_TAB[key]
              if (target) tabsToMark.add(target)
            }
            markDirty([...tabsToMark])
          }}
        >
          <div className="v2-block" style={{ marginBottom: 0 }}>
            <div className="v2-block-toolbar" style={{ borderBottom: 0 }}>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {dirtyTabs.size ? `有 ${dirtyTabs.size} 个标签页存在未保存修改` : '修改后请点击保存'}
              </Typography.Text>
              <div className="v2-block-toolbar-right">
                <Button icon={<ReloadOutlined spin={loading} />} disabled={loading || saving} onClick={reload}>
                  重新加载
                </Button>
                <Button
                  type="primary"
                  icon={<SaveOutlined />}
                  loading={saving}
                  disabled={loading || !dirtyTabs.size}
                  onClick={() => void saveCurrent()}
                >
                  保存
                </Button>
              </div>
            </div>
            <Tabs
              activeKey={tab}
              onChange={(key) => {
                const next = key as TabKey
                setTab(next)
                setSearchParams(
                  (prev) => {
                    const params = new URLSearchParams(prev)
                    if (next === 'site') params.delete('tab')
                    else params.set('tab', next)
                    return params
                  },
                  { replace: true },
                )
              }}
              items={tabs}
              size="large"
              destroyOnHidden={false}
              tabBarStyle={{ margin: 0, padding: '0 20px' }}
            />
          </div>
        </Form>
      )}
    </div>
  )
}

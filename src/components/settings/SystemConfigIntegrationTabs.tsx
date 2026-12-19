import { Button, Flex, Form, Input } from 'antd'
import { ApiOutlined, SendOutlined } from '@ant-design/icons'
import {
  InputRow,
  NumberRow,
  SelectRow,
  SettingRow,
  SwitchRow,
} from './SystemSettingRows'

export function ServerTab() {
  return (
          <>
            <InputRow name="server_api_url" title="节点对接API地址" placeholder="https://node.example.com" />
            <InputRow name="server_token" title="通讯密钥" description="与节点通讯的密钥，以便数据不会被他人获取，至少 16 位。" placeholder="至少 16 位" />
            <NumberRow name="server_pull_interval" title="节点从面板获取数据的间隔频率（秒）" min={1} />
            <NumberRow name="server_push_interval" title="节点推送动作轮询间隔（秒）" min={1} />
            <NumberRow name="server_node_report_min_traffic" title="节点用户流量上报最低阈值（Kb）" description="低于阈值的流量上报会被忽略。" min={0} />
            <NumberRow name="server_device_online_min_traffic" title="节点用户设备数统计最低阈值（Kb）" min={0} />
            <SwitchRow name="device_limit_mode" title="全局设备数限制采用宽松模式" description="开启后同一 IP 的多个节点只计为一个设备。" numeric />
          </>
  )
}

export function EmailTab({
  emailTemplates,
  testing,
  onTest,
}: {
  emailTemplates: string[]
  testing: boolean
  onTest: () => void
}) {
  return (
          <>
            <div className="v2-alert v2-alert-warning" style={{ margin: 20 }}>
              更改邮件配置后需要重启队列服务（Horizon / supervisor）。本页配置优先级高于 .env 中的邮件配置。
            </div>
            <InputRow name="email_host" title="发信服务器" placeholder="smtp.example.com" />
            <InputRow name="email_port" title="发信端口" placeholder="465" />
            <SelectRow
              name="email_encryption"
              title="发信加密方式"
              options={[
                { label: '不加密', value: '' },
                { label: 'SSL', value: 'ssl' },
                { label: 'TLS', value: 'tls' },
              ]}
            />
            <InputRow name="email_username" title="发信用户名" placeholder="noreply@example.com" />
            <InputRow name="email_password" title="发信密码（SMTP密码）" placeholder="留空表示不修改" />
            <InputRow name="email_from_address" title="发件地址" placeholder="noreply@example.com" />
            <SelectRow
              name="email_template"
              title="邮件模板"
              options={
                emailTemplates.length
                  ? emailTemplates.map((item) => ({ label: item, value: item }))
                  : [{ label: 'default', value: 'default' }]
              }
            />
            <SettingRow title="发送测试邮件" description="测试邮件会发送到当前登录管理员的邮箱，后端同步发送，可能需要数秒。">
              <Button icon={<SendOutlined />} loading={testing} onClick={() => onTest()}>
                发送测试邮件
              </Button>
            </SettingRow>
          </>
  )
}

export function TelegramTab({
  webhookLoading,
  onWebhook,
}: {
  webhookLoading: boolean
  onWebhook: () => void
}) {
  return (
          <>
            <SettingRow title="机器人Token" description="建议先保存 Token，再设置 Webhook。">
              <Flex gap={8}>
                <Form.Item name="telegram_bot_token" noStyle>
                  <Input placeholder="123456:ABC..." aria-label="机器人Token" style={{ flex: 1 }} />
                </Form.Item>
                <Button icon={<ApiOutlined />} loading={webhookLoading} onClick={() => onWebhook()} style={{ flexShrink: 0 }}>
                  设置 Webhook
                </Button>
              </Flex>
            </SettingRow>
            <SwitchRow name="telegram_bot_enable" title="开启机器人通知" description="开启后可通过 Bot 接收通知。" />
            <InputRow name="telegram_discuss_link" title="群组地址" placeholder="https://t.me/..." />
          </>
  )
}

export function AppTab() {
  return (
          <>
            <div className="v2-alert v2-alert-info" style={{ margin: 20 }}>
              用于自有客户端（APP）的版本管理与更新入口；填写后会展示在前台下载页。
            </div>
            {[
              { prefix: 'windows', label: 'Windows 客户端' },
              { prefix: 'macos', label: 'macOS 客户端' },
              { prefix: 'android', label: 'Android 客户端' },
            ].map((os) => (
              <div key={os.prefix}>
                <InputRow name={`${os.prefix}_version`} title={`${os.label} - 版本号`} placeholder="例如 1.0.0" />
                <InputRow name={`${os.prefix}_download_url`} title={`${os.label} - 下载地址`} placeholder="https://example.com/download" />
              </div>
            ))}
          </>
  )
}

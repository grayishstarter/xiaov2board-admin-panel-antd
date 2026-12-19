import { Form } from 'antd'
import type { Plan } from '@/types/api'
import {
  InputRow,
  NumberRow,
  SelectRow,
  SwitchRow,
} from './SystemSettingRows'

export function SiteTab({ plans }: { plans: Plan[] }) {
  return (
          <>
            <InputRow name="app_name" title="站点名称" description="用于显示需要站点名称的地方。" placeholder="请输入站点名称" />
            <InputRow name="app_description" title="站点描述" description="用于显示需要站点描述的地方。" placeholder="请输入站点描述" />
            <InputRow name="app_url" title="站点网址" description="当前网站最新网址，将会在邮件等需要用于网址处体现。" placeholder="请输入站点URL，末尾不要/" />
            <SwitchRow name="force_https" title="强制HTTPS" description="当站点没有使用HTTPS，CDN或反代开启强制HTTPS时需要开启。" />
            <InputRow name="logo" title="LOGO" description="用于显示需要LOGO的地方。" placeholder="请输入LOGO URL，末尾不要/" />
            <InputRow name="subscribe_url" title="订阅URL" description="用于订阅所使用，留空则为站点URL。如需多个订阅URL随机获取请使用逗号进行分割。" textarea rows={3} placeholder="请输入订阅URL" />
            <InputRow name="subscribe_path" title="订阅路径" description="如需更换不同的订阅路径请设置，以 / 开头。" placeholder="默认 /api/v1/client/subscribe" />
            <InputRow name="tos_url" title="用户条款(TOS)URL" description="用户条款页面地址。" placeholder="https://example.com/tos" />
            <SwitchRow name="stop_register" title="停止新用户注册" description="开启后任何人都将无法注册。" />
            <SelectRow
              name="try_out_plan_id"
              title="注册试用"
              description="选择「关闭」即不提供试用；没有选项时请先到订阅管理添加。"
              options={[
                { label: '关闭', value: 0 },
                ...plans.map((plan) => ({ label: plan.name, value: plan.id })),
              ]}
            />
            <NumberRow name="try_out_hour" title="试用时间（小时）" min={1} />
            <InputRow name="currency" title="货币单位" description="仅用于展示使用，更改后系统中所有的货币单位都将发生变更。" placeholder="CNY" />
            <InputRow name="currency_symbol" title="货币符号" placeholder="¥" />
          </>
  )
}

export function SafeTab() {
  const form = Form.useFormInstance()
  const recaptchaVisible = Form.useWatch('recaptcha_enable', form)
  const whitelistVisible = Form.useWatch('email_whitelist_enable', form)
  const regLimitVisible = Form.useWatch('register_limit_by_ip_enable', form)
  const pwdLimitVisible = Form.useWatch('password_limit_enable', form)

  return (
          <>
            <div className="v2-alert v2-alert-warning" style={{ margin: 20 }}>
              修改后台路径后，默认后台地址与 API 前缀会一起变化；替换模式下刷新页面即可生效。
            </div>
            <SwitchRow name="email_verify" title="邮箱验证" description="注册与找回密码需要验证码。" />
            <SwitchRow name="email_gmail_limit_enable" title="禁止使用Gmail多别名" description="禁止 Gmail + / . 别名注册。" />
            <SwitchRow name="safe_mode_enable" title="安全模式" description="限制站点域名访问。" />
            <InputRow name="secure_path" title="后台路径" description="修改后将会改变原有的后台管理路径，至少 8 位，仅允许字母、数字、下划线与连字符。" placeholder="your-secure-path" />
            <SwitchRow name="email_whitelist_enable" title="邮箱后缀白名单" description="仅允许指定邮箱后缀注册。" />
            {whitelistVisible ? (
              <InputRow name="email_whitelist_suffix_text" title="白名单后缀" description="逗号分割支持多域名，可拖动调整高度。" placeholder="gmail.com, qq.com, 163.com" textarea rows={4} />
            ) : null}
            <SwitchRow name="recaptcha_enable" title="防机器人" description="注册与登录时校验 reCAPTCHA。" />
            {recaptchaVisible ? (
              <>
                <InputRow name="recaptcha_key" title="密钥" description="服务端密钥。" />
                <InputRow name="recaptcha_site_key" title="网站密钥" description="前端站点密钥。" />
              </>
            ) : null}
            <SwitchRow name="register_limit_by_ip_enable" title="IP注册限制" description="同一 IP 在时间窗口内限制注册次数。" />
            {regLimitVisible ? (
              <>
                <NumberRow name="register_limit_count" title="次数" min={1} />
                <NumberRow name="register_limit_expire" title="惩罚时间（分钟）" min={1} />
              </>
            ) : null}
            <SwitchRow name="password_limit_enable" title="防爆破限制" description="连续错误后暂时锁定登录。" />
            {pwdLimitVisible ? (
              <>
                <NumberRow name="password_limit_count" title="次数" min={1} />
                <NumberRow name="password_limit_expire" title="惩罚时间（分钟）" min={1} />
              </>
            ) : null}
          </>
  )
}

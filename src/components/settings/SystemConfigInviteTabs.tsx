import { Form } from 'antd'
import {
  InputRow,
  NumberRow,
  SelectRow,
  SwitchRow,
} from './SystemSettingRows'

export function InviteTab() {
  const form = Form.useFormInstance()
  const distributionEnabled = Form.useWatch('commission_distribution_enable', form)

  return (
          <>
            <SwitchRow name="invite_force" title="开启强制邀请" description="新用户注册必须填写邀请码。" />
            <NumberRow
              name="invite_commission"
              title="邀请佣金百分比"
              description="默认全局的佣金分配比例，你可以在用户管理单独配置单个比例。"
              min={0}
              max={100}
              suffix="%"
            />
            <NumberRow name="invite_gen_limit" title="用户可创建邀请码上限" min={0} />
            <SwitchRow name="invite_never_expire" title="邀请码永不失效" description="关闭后邀请码按系统规则过期。" />
            <SwitchRow name="commission_first_time_enable" title="佣金仅首次发放" description="开启后复购不再产生佣金。" />
            <SwitchRow name="commission_auto_check_enable" title="佣金自动确认" description="订单完成 3 天后自动确认。" />
            <NumberRow
              name="commission_withdraw_limit"
              title="提现单申请门槛（元）"
              description="为空则不限制。"
              min={0}
              step={0.01}
              suffix="元"
            />
            <InputRow
              name="commission_withdraw_method_text"
              title="提现方式"
              description="可以支持的提现方式，逗号分割；留空则不提供提现方式。"
              placeholder="支付宝, USDT, Paypal"
            />
            <SwitchRow name="withdraw_close_enable" title="关闭提现" description="关闭后将禁止用户申请提现，且邀请佣金将会直接进入用户余额。" />
            <SwitchRow name="commission_distribution_enable" title="三级分销" description="开启后可设置一至三级邀请人比例。" />
            {distributionEnabled ? (
              <>
                <NumberRow name="commission_distribution_l1" title="一级邀请人比例" min={0} max={100} suffix="%" />
                <NumberRow name="commission_distribution_l2" title="二级邀请人比例" min={0} max={100} suffix="%" />
                <NumberRow name="commission_distribution_l3" title="三级邀请人比例" min={0} max={100} suffix="%" />
              </>
            ) : null}
          </>
  )
}

export function FrontendTab() {
  return (
          <>
            <div className="v2-alert v2-alert-warning" style={{ margin: 20 }}>
              如果你采用前后分离的方式部署V2board，那么主题配置将不会生效。
            </div>
            <SelectRow
              name="frontend_theme_sidebar"
              title="边栏风格"
              options={[
                { label: '亮', value: 'light' },
                { label: '暗', value: 'dark' },
              ]}
            />
            <SelectRow
              name="frontend_theme_header"
              title="头部风格"
              options={[
                { label: '亮', value: 'light' },
                { label: '暗', value: 'dark' },
              ]}
            />
            <SelectRow
              name="frontend_theme_color"
              title="主题色"
              options={[
                { label: '默认', value: 'default' },
                { label: '黑色', value: 'black' },
                { label: '暗蓝色', value: 'darkblue' },
                { label: '奶绿色', value: 'green' },
              ]}
            />
            <InputRow name="frontend_background_url" title="背景" description="将会在后台登录页面进行展示。" placeholder="https://example.com/background.jpg" />
          </>
  )
}

import { Button, Flex, Form, Input } from 'antd'
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import {
  NumberRow,
  SelectRow,
  SettingRow,
  SwitchRow,
} from './SystemSettingRows'

export function SubscribeTab() {
  const form = Form.useFormInstance()
  const subscribeMethod = Form.useWatch('show_subscribe_method', form)

  return (
          <>
            <SwitchRow name="plan_change_enable" title="允许用户更改订阅" description="用户可在套餐间切换。" />
            <SelectRow
              name="reset_traffic_method"
              title="全局流量重置方式"
              description="全局流量重置方式，默认每月。"
              options={[
                { label: '每月 1 号', value: 0 },
                { label: '按月重置', value: 1 },
                { label: '不重置', value: 2 },
                { label: '每年 1 月 1 日', value: 3 },
                { label: '按年重置', value: 4 },
              ]}
            />
            <SwitchRow name="surplus_enable" title="开启折抵方案" description="变更套餐时折抵剩余价值。" />
            <SwitchRow name="allow_new_period" title="允许提前开启流量周期" description="流量用尽后允许提前开启新周期。" />
            <SelectRow
              name="new_order_event_id"
              title="当订阅新购时触发事件"
              options={[
                { label: '不执行任何动作', value: 0 },
                { label: '重置用户流量', value: 1 },
              ]}
            />
            <SelectRow
              name="renew_order_event_id"
              title="当订阅续费时触发事件"
              options={[
                { label: '不执行任何动作', value: 0 },
                { label: '重置用户流量', value: 1 },
              ]}
            />
            <SelectRow
              name="change_order_event_id"
              title="当订阅变更时触发事件"
              options={[
                { label: '不执行任何动作', value: 0 },
                { label: '重置用户流量', value: 1 },
              ]}
            />
            <SwitchRow name="show_info_to_server_enable" title="在订阅中展示订阅信息" description="节点端可读取订阅标识。" />
            <SelectRow
              name="show_subscribe_method"
              title="订阅链接生效模式"
              options={[
                { label: '永久有效', value: 0 },
                { label: '一次性有效', value: 1 },
                { label: '限时有效', value: 2 },
              ]}
            />
            {Number(subscribeMethod) === 2 ? (
              <NumberRow name="show_subscribe_expire" title="订阅链接有效时间（分钟）" min={0} />
            ) : null}
          </>
  )
}

export function DepositTab({ onDirty }: { onDirty: () => void }) {
  const form = Form.useFormInstance()
  const depositRows: string[] = Form.useWatch('deposit_bounus', form) || []

  const updateDepositRow = (index: number, part: 'amount' | 'bonus', value: string) => {
    const rows = [...(Array.isArray(depositRows) ? depositRows : [])]
    if (!rows.length) rows.push('')
    const [amount = '', bonus = ''] = String(rows[index] || '').split(':')
    rows[index] = part === 'amount' ? `${value}:${bonus}` : `${amount}:${value}`
    form.setFieldValue('deposit_bounus', rows)
    onDirty()
  }

  const addDepositRow = () => {
    const rows = [...(Array.isArray(depositRows) ? depositRows : []), '']
    form.setFieldValue('deposit_bounus', rows)
    onDirty()
  }

  const removeDepositRow = (index: number) => {
    const rows = (Array.isArray(depositRows) ? depositRows : []).filter((_, i) => i !== index)
    form.setFieldValue('deposit_bounus', rows)
    onDirty()
  }

  return (
          <SettingRow
            title="充值奖励"
            description="充值一定金额可以获得的奖励，格式为「充值金额:奖励金额」，单位元。留空行会被忽略。"
          >
            <Form.Item name="deposit_bounus" noStyle>
              <Input type="hidden" />
            </Form.Item>
            <div>
              {!depositRows.length ? (
                <div style={{ color: 'var(--v2-text-tertiary)', fontSize: 13, marginBottom: 8 }}>暂无充值奖励档位</div>
              ) : null}
              {depositRows.map((row, index) => {
                const [amount = '', bonus = ''] = String(row || '').split(':')
                return (
                  <Flex key={index} gap={8} align="center" style={{ marginBottom: 8 }} wrap>
                    <Input
                      type="number"
                      min={0}
                      step={0.01}
                      value={amount}
                      placeholder="充值金额"
                      prefix="充值"
                      onChange={(event) => updateDepositRow(index, 'amount', event.target.value)}
                      style={{ width: 200 }}
                    />
                    <Input
                      type="number"
                      min={0}
                      step={0.01}
                      value={bonus}
                      placeholder="奖励金额"
                      prefix="赠送"
                      onChange={(event) => updateDepositRow(index, 'bonus', event.target.value)}
                      style={{ width: 200 }}
                    />
                    <Button danger icon={<DeleteOutlined />} onClick={() => removeDepositRow(index)}>
                      删除
                    </Button>
                  </Flex>
                )
              })}
              <Button icon={<PlusOutlined />} size="small" onClick={addDepositRow}>
                添加档位
              </Button>
            </div>
          </SettingRow>
  )
}

export function TicketTab() {
  return (
          <SelectRow
            name="ticket_status"
            title="工单开放范围"
            description="控制哪些用户可以提交工单。关闭工单后，用户端将不再显示提交入口。"
            options={[
              { label: '完全开放工单', value: 0 },
              { label: '仅限有付费订单用户', value: 1 },
              { label: '完全禁止工单', value: 2 },
            ]}
          />
  )
}

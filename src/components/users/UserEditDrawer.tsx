import { useEffect, useState } from 'react'
import {
  App as AntdApp,
  Button,
  Col,
  DatePicker,
  Drawer,
  Flex,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Skeleton,
  Switch,
} from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { fetchGroups } from '@/api/nodes'
import { fetchPlans } from '@/api/plans'
import { fetchUserDetail, updateUser } from '@/api/users'
import { useResponsiveDrawerSize } from '@/hooks/useResponsiveDrawerSize'
import { errorMessage } from '@/lib/http'
import { formatGb, gbToBytes, getCurrencySymbol } from '@/lib/format'
import type { Plan, ServerGroup, User } from '@/types/api'

interface UserEditForm {
  email?: string
  invite_user_email?: string
  password?: string
  balance?: number
  commission_balance?: number
  u?: number
  d?: number
  transfer_enable?: number
  device_limit?: number | null
  expired_at?: Dayjs | null
  plan_id?: string
  group_id?: number | null
  banned?: number
  commission_type?: number
  commission_rate?: number | null
  discount?: number | null
  speed_limit?: number | null
  is_admin?: boolean
  is_staff?: boolean
  remarks?: string
}

interface UserEditDrawerProps {
  open: boolean
  user: User | null
  onClose: () => void
  onSaved?: () => void | Promise<void>
  /** 列表页已有字典数据时可直接传入，缺省时抽屉打开后自行加载 */
  plans?: Plan[]
  groups?: ServerGroup[]
}

/** 用户编辑抽屉：用户管理列表与工单详情共用 */
export default function UserEditDrawer({
  open,
  user,
  onClose,
  onSaved,
  plans: plansProp,
  groups: groupsProp,
}: UserEditDrawerProps) {
  const { message } = AntdApp.useApp()
  const drawerSize = useResponsiveDrawerSize('form')
  const [form] = Form.useForm<UserEditForm>()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [loadedPlans, setLoadedPlans] = useState<Plan[]>([])
  const [loadedGroups, setLoadedGroups] = useState<ServerGroup[]>([])
  const plans = plansProp ?? loadedPlans
  const groups = groupsProp ?? loadedGroups
  const currencySymbol = getCurrencySymbol()

  const applyUser = (full: User) => {
    setEditingUser(full)
    form.resetFields()
    form.setFieldsValue({
      email: full.email,
      invite_user_email: full.invite_user?.email || '',
      password: '',
      balance: Number(full.balance || 0) / 100,
      commission_balance: Number(full.commission_balance || 0) / 100,
      u: formatGb(full.u),
      d: formatGb(full.d),
      transfer_enable: formatGb(full.transfer_enable),
      device_limit: full.device_limit ?? null,
      expired_at:
        full.expired_at !== null && full.expired_at !== undefined
          ? dayjs.unix(Number(full.expired_at))
          : null,
      plan_id: full.plan_id ? String(full.plan_id) : 'none',
      group_id: full.group_id ?? null,
      banned: Number(full.banned) === 1 ? 1 : 0,
      commission_type: Number(full.commission_type ?? 0),
      commission_rate: full.commission_rate ?? null,
      discount: full.discount ?? null,
      speed_limit: full.speed_limit ?? null,
      is_admin: Number(full.is_admin) === 1,
      is_staff: Number(full.is_staff) === 1,
      remarks: full.remarks || '',
    })
  }

  useEffect(() => {
    if (!open || !user) return
    let alive = true
    setEditingUser(user)
    form.resetFields()
    setLoading(true)

    if (!plansProp) {
      fetchPlans()
        .then((list) => {
          if (alive) setLoadedPlans(list ?? [])
        })
        .catch(() => {
          if (alive) setLoadedPlans([])
        })
    }
    if (!groupsProp) {
      fetchGroups()
        .then((list) => {
          if (alive) setLoadedGroups(list ?? [])
        })
        .catch(() => {
          if (alive) setLoadedGroups([])
        })
    }

    void (async () => {
      try {
        const full = user.invite_user ? user : await fetchUserDetail(user.id)
        if (!alive) return
        applyUser(user.invite_user ? full : { ...user, ...full })
      } catch {
        if (alive) applyUser(user)
      } finally {
        if (alive) setLoading(false)
      }
    })()

    return () => {
      alive = false
    }
    // 仅在打开或切换到其他用户时重新初始化
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user])

  const submit = async (values: UserEditForm) => {
    if (!editingUser) return
    setSaving(true)
    try {
      await updateUser({
        id: editingUser.id,
        email: String(values.email || '').trim(),
        invite_user_email: values.invite_user_email || '',
        password: values.password || undefined,
        balance: Math.round(Number(values.balance || 0) * 100),
        commission_balance: Math.round(Number(values.commission_balance || 0) * 100),
        u: gbToBytes(values.u),
        d: gbToBytes(values.d),
        transfer_enable: gbToBytes(values.transfer_enable),
        device_limit: values.device_limit ?? null,
        expired_at: values.expired_at ? values.expired_at.unix() : null,
        plan_id: values.plan_id && values.plan_id !== 'none' ? Number(values.plan_id) : null,
        group_id: values.group_id ?? null,
        banned: Number(values.banned) === 1 ? 1 : 0,
        commission_type: Number(values.commission_type ?? 0),
        commission_rate: values.commission_rate ?? null,
        discount: values.discount ?? null,
        speed_limit: values.speed_limit ?? null,
        is_admin: values.is_admin ? 1 : 0,
        is_staff: values.is_staff ? 1 : 0,
        remarks: values.remarks || '',
      })
      message.success('用户已保存')
      onClose()
      try {
        await onSaved?.()
      } catch {
        // 保存成功后的列表刷新失败不影响本次提示
      }
    } catch (err) {
      message.error(errorMessage(err) || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      size={drawerSize}
      destroyOnHidden
      title="编辑用户"
      footer={
        <Flex justify="flex-end" gap={8}>
          <Button onClick={onClose}>取消</Button>
          <Button type="primary" loading={saving} disabled={loading} onClick={() => form.submit()}>
            提交
          </Button>
        </Flex>
      }
    >
      {loading ? <Skeleton active paragraph={{ rows: 12 }} /> : null}
      <div style={loading ? { display: 'none' } : undefined}>
        <Form<UserEditForm> form={form} layout="vertical" onFinish={submit} requiredMark={false}>
          <Form.Item
            name="email"
            label="邮箱"
            rules={[
              { required: true, message: '请输入邮箱' },
              { type: 'email', message: '邮箱格式不正确' },
            ]}
          >
            <Input placeholder="请输入邮箱" />
          </Form.Item>
          <Form.Item name="invite_user_email" label="邀请人邮箱">
            <Input placeholder="请输入邀请人邮箱" />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ min: 8, message: '密码至少 8 位' }]}>
            <Input placeholder="如需修改密码请输入" autoComplete="new-password" />
          </Form.Item>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="balance" label="余额">
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  step={0.01}
                  suffix={currencySymbol}
                  placeholder="余额"
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="commission_balance" label="推广佣金">
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  step={0.01}
                  suffix={currencySymbol}
                  placeholder="推广佣金"
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="u" label="已用上行">
                <InputNumber style={{ width: '100%' }} min={0} step={0.01} suffix="GB" placeholder="已用上行" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="d" label="已用下行">
                <InputNumber style={{ width: '100%' }} min={0} step={0.01} suffix="GB" placeholder="已用下行" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="transfer_enable" label="流量">
            <InputNumber style={{ width: '100%' }} min={0} suffix="GB" placeholder="请输入流量" />
          </Form.Item>
          <Form.Item name="device_limit" label="设备数限制">
            <InputNumber style={{ width: '100%' }} min={0} placeholder="留空则不限制" />
          </Form.Item>
          <Form.Item name="expired_at" label="到期时间">
            <DatePicker showTime style={{ width: '100%' }} placeholder="长期有效" />
          </Form.Item>
          <Form.Item name="plan_id" label="订阅计划">
            <Select
              placeholder="请选择用户订阅计划"
              options={[
                { label: '无套餐', value: 'none' },
                ...plans.map((plan) => ({ label: plan.name, value: String(plan.id) })),
              ]}
            />
          </Form.Item>
          <Form.Item name="group_id" label="权限组">
            <Select
              placeholder="请选择权限组"
              options={groups.map((group) => ({ label: group.name, value: group.id }))}
            />
          </Form.Item>
          <Form.Item name="banned" label="账户状态">
            <Select
              options={[
                { label: '正常', value: 0 },
                { label: '封禁', value: 1 },
              ]}
            />
          </Form.Item>
          <Form.Item name="commission_type" label="推荐返利类型">
            <Select
              options={[
                { label: '跟随系统设置', value: 0 },
                { label: '循环返利', value: 1 },
                { label: '首次返利', value: 2 },
              ]}
            />
          </Form.Item>
          <Form.Item name="commission_rate" label="推荐返利比例">
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              max={100}
              suffix="%"
              placeholder="请输入推荐返利比例(为空则跟随站点设置返利比例)"
            />
          </Form.Item>
          <Form.Item
            name="discount"
            label="专享折扣比例"
            tooltip="设置后该用户购买任何订阅将始终享受该折扣"
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              max={100}
              suffix="%"
              placeholder="请输入专享折扣比例"
            />
          </Form.Item>
          <Form.Item name="speed_limit" label="限速">
            <InputNumber style={{ width: '100%' }} min={0} suffix="Mbps" placeholder="留空则不限制" />
          </Form.Item>
          <Form.Item name="is_admin" label="是否管理员" valuePropName="checked">
            <Switch size="small" />
          </Form.Item>
          <Form.Item name="is_staff" label="是否员工" valuePropName="checked">
            <Switch size="small" />
          </Form.Item>
          <Form.Item name="remarks" label="备注">
            <Input.TextArea rows={4} placeholder="请在这里记录.." />
          </Form.Item>
        </Form>
      </div>
    </Drawer>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import {
  App as AntdApp,
  Button,
  Col,
  Divider,
  Drawer,
  Dropdown,
  Empty,
  Flex,
  Form,
  Input,
  InputNumber,
  Pagination,
  Row,
  Select,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
  type MenuProps,
  type TableColumnsType,
} from 'antd'
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  CheckOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  HolderOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  SaveOutlined,
  SearchOutlined,
  UserOutlined,
} from '@ant-design/icons'
import {
  copyNode,
  dropNode,
  fetchGroups,
  fetchNodes,
  fetchRoutes,
  protocolEndpoint,
  saveGroup,
  saveNode,
  sortNodes,
  updateNodeShow,
} from '@/api/nodes'
import { errorMessage } from '@/lib/http'
import { copyText } from '@/lib/clipboard'
import { usePendingIds } from '@/hooks/usePendingIds'
import { useCopyFeedback } from '@/hooks/useCopyFeedback'
import { useResponsiveDrawerSize } from '@/hooks/useResponsiveDrawerSize'
import MobileCardList from '@/components/MobileCardList'
import RefreshButton from '@/components/RefreshButton'
import RowActions from '@/components/RowActions'
import TableEmpty from '@/components/TableEmpty'
import TableSkeleton from '@/components/TableSkeleton'
import { PROTOCOL_OPTIONS, protocolLabel, protocolTagColor } from '@/lib/constants'
import {
  JSON_FIELDS,
  buildNodePayload,
  defaultNodeForm,
  nodeToForm,
  type NodeFormState,
} from '@/lib/node-form'
import type { ServerGroup, ServerNode, ServerProtocol, ServerRoute } from '@/types/api'
import TableSettings from '@/components/TableSettings'
import { useTablePrefs, type TableColumnOption } from '@/hooks/useTablePrefs'
import { useIsMobile } from '@/hooks/useIsMobile'

const NETWORK_OPTIONS = [
  { label: 'TCP', value: 'tcp' },
  { label: 'WebSocket', value: 'ws' },
  { label: 'gRPC', value: 'grpc' },
  { label: 'HTTP', value: 'http' },
  { label: 'HTTP Upgrade', value: 'httpupgrade' },
  { label: 'XHTTP', value: 'xhttp' },
  { label: 'mKCP', value: 'kcp' },
  { label: 'QUIC', value: 'quic' },
  { label: 'Domain Socket', value: 'domainsocket' },
]

const FLOW_OPTIONS = [
  { label: '无', value: '' },
  { label: 'xtls-rprx-vision', value: 'xtls-rprx-vision' },
]

const V2NODE_PROTOCOL_OPTIONS = [
  { label: 'Shadowsocks', value: 'shadowsocks' },
  { label: 'VMess', value: 'vmess' },
  { label: 'VLESS', value: 'vless' },
  { label: 'Trojan', value: 'trojan' },
  { label: 'TUIC', value: 'tuic' },
  { label: 'Hysteria2', value: 'hysteria2' },
  { label: 'AnyTLS', value: 'anytls' },
]

const TLS_OPTIONS = [
  { label: '无 TLS', value: '0' },
  { label: 'TLS', value: '1' },
  { label: 'Reality', value: '2' },
]

const UDP_RELAY_OPTIONS = [
  { label: 'native', value: 'native' },
  { label: 'quic', value: 'quic' },
]

const CONGESTION_OPTIONS = [
  { label: 'cubic', value: 'cubic' },
  { label: 'new_reno', value: 'new_reno' },
  { label: 'bbr', value: 'bbr' },
]

function normalizeType(type: string): ServerProtocol {
  return (type === 'v2ray' ? 'vmess' : type) as ServerProtocol
}

function ProtocolTag({ type, label }: { type: string; label: string }) {
  return (
    <Tag color={protocolTagColor(type)} style={{ marginInlineEnd: 0 }}>
      {label}
    </Tag>
  )
}

function nodeKey(node: ServerNode) {
  return `${node.type}-${node.id}`
}

const NODE_STATUS_META: Record<number, { label: string; className: string }> = {
  0: { label: '未运行', className: 'is-offline' },
  1: { label: '待推送 / 上报异常', className: 'is-warning' },
  2: { label: '运行正常', className: 'is-online' },
}

interface NodeFormDrawerProps {
  open: boolean
  mode: 'create' | 'edit'
  initialType: ServerProtocol
  node: ServerNode | null
  groups: ServerGroup[]
  routes: ServerRoute[]
  nodes: ServerNode[]
  onGroupsLoaded: (groups: ServerGroup[]) => void
  onClose: () => void
  onSaved: () => void
}

function NodeFormDrawer({
  open,
  mode,
  initialType,
  node,
  groups,
  routes,
  nodes,
  onGroupsLoaded,
  onClose,
  onSaved,
}: NodeFormDrawerProps) {
  const { message } = AntdApp.useApp()
  const { copiedKey, markCopied } = useCopyFeedback<string>()
  const drawerSize = useResponsiveDrawerSize('form')
  const [form, setForm] = useState<NodeFormState>(() => defaultNodeForm(initialType))
  const [saving, setSaving] = useState(false)
  const [showGroupInput, setShowGroupInput] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [creatingGroup, setCreatingGroup] = useState(false)

  useEffect(() => {
    if (!open) return
    setShowGroupInput(false)
    setNewGroupName('')
    if (mode === 'edit' && node) {
      setForm(nodeToForm(node))
    } else {
      const next = defaultNodeForm(initialType)
      if (groups.length) next.group_id = [groups[0].id]
      setForm(next)
    }
    // 仅在打开/切换目标节点时重置；权限组列表刷新不应清空正在编辑的表单
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, node, initialType])

  const set = <K extends keyof NodeFormState>(key: K, value: NodeFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const isCreate = mode === 'create'
  const jsonFields = JSON_FIELDS[form.type] || []

  const changeType = (nextType: ServerProtocol) => {
    const common = {
      name: form.name,
      host: form.host,
      port: form.port,
      server_port: form.server_port,
      group_id: form.group_id,
      route_id: form.route_id,
      parent_id: form.parent_id,
      tags: form.tags,
      rate: form.rate,
      show: form.show,
    }
    setForm({ ...defaultNodeForm(nextType), ...common })
  }

  const createGroup = async () => {
    const name = newGroupName.trim()
    if (!name) {
      message.error('请输入权限组名称')
      return
    }
    setCreatingGroup(true)
    try {
      await saveGroup({ name })
      const nextGroups = await fetchGroups()
      onGroupsLoaded(nextGroups)
      const created = nextGroups.find((group) => group.name === name)
      if (created && !form.group_id.includes(created.id)) {
        set('group_id', [...form.group_id, created.id])
      }
      setNewGroupName('')
      setShowGroupInput(false)
      message.success('权限组已创建')
    } catch (err) {
      message.error(errorMessage(err) || '创建失败')
    } finally {
      setCreatingGroup(false)
    }
  }

  const parentOptions = useMemo(() => {
    const sameType = nodes.filter(
      (item) => Number(item.id) !== Number(node?.id) && normalizeType(String(item.type)) === form.type,
    )
    return [
      { label: '无父节点', value: 'none' },
      ...sameType.map((item) => ({ label: `#${item.id} · ${item.name}`, value: String(item.id) })),
    ]
  }, [nodes, node, form.type])

  const typeOptions = PROTOCOL_OPTIONS.map((item) => ({
    label: <ProtocolTag type={item.value} label={item.label} />,
    value: item.value,
  }))

  const copyInstallCommand = async () => {
    const command = node?.install_command
    if (!command) return
    try {
      await copyText(String(command))
      markCopied('install-command')
      message.success('安装指令已复制')
    } catch {
      message.error('复制失败')
    }
  }

  const submit = async () => {
    if (!form.name.trim()) {
      message.error('请输入节点名称')
      return
    }
    if (!form.host.trim()) {
      message.error('请输入节点地址')
      return
    }
    if (!form.group_id.length) {
      message.error('请至少选择一个权限组')
      return
    }
    setSaving(true)
    try {
      const payload = buildNodePayload(form)
      await saveNode(form.type, payload)
      message.success(isCreate ? '节点已创建' : '节点已保存')
      onSaved()
      onClose()
    } catch (err) {
      message.error(errorMessage(err) || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const tagsValue = form.tags
    ? form.tags
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    : []

  return (
    <Drawer
      open={open}
      onClose={onClose}
      size={drawerSize}
      title={isCreate ? '添加节点' : `编辑节点 · ${protocolLabel(form.type)}`}
      footer={
        <Flex justify="flex-end" gap={8}>
          <Button onClick={onClose}>取消</Button>
          <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={() => void submit()}>
            提交
          </Button>
        </Flex>
      }
    >
      {isCreate ? (
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          选择协议并填写节点信息，保存后会出现在节点列表中。
        </Typography.Paragraph>
      ) : null}

      <Form layout="vertical" component={false} requiredMark={false}>
      <Row gutter={12}>
        {isCreate ? (
          <Col span={24}>
            <Form.Item label="协议">
              <Select value={form.type} options={typeOptions} onChange={(value) => changeType(value as ServerProtocol)} />
            </Form.Item>
          </Col>
        ) : null}
        <Col xs={24} sm={12}>
          <Form.Item label="节点名称">
            <Input value={form.name} onChange={(event) => set('name', event.target.value)} placeholder="请输入节点名称" />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item label="倍率">
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              step={0.1}
              value={form.rate}
              onChange={(value) => set('rate', Number(value ?? 0))}
              placeholder="请输入节点倍率"
              suffix="x"
            />
          </Form.Item>
        </Col>
        <Col span={24}>
          <Form.Item label="节点标签">
            <Select
              mode="tags"
              value={tagsValue}
              onChange={(values: string[]) => set('tags', values.join(','))}
              placeholder="输入后回车添加标签"
              tokenSeparators={[',']}
            />
          </Form.Item>
        </Col>
        <Col span={24}>
          <Form.Item label="权限组">
            <Flex gap={8}>
              <Select
                mode="multiple"
                style={{ flex: 1 }}
                value={form.group_id}
                placeholder="请选择权限组"
                options={groups.map((group) => ({ label: group.name, value: group.id }))}
                onChange={(values: number[]) => set('group_id', values.map(Number))}
              />
              <Button onClick={() => setShowGroupInput((value) => !value)} style={{ flexShrink: 0 }}>
                添加权限组
              </Button>
            </Flex>
          </Form.Item>
          {showGroupInput ? (
            <Flex gap={8} style={{ marginBottom: 16 }}>
              <Input
                value={newGroupName}
                onChange={(event) => setNewGroupName(event.target.value)}
                placeholder="例如 标准"
                onPressEnter={(event) => {
                  event.preventDefault()
                  void createGroup()
                }}
              />
              <Button loading={creatingGroup} onClick={() => void createGroup()}>
                保存
              </Button>
            </Flex>
          ) : null}
        </Col>

        {/* ===== 各协议字段顺序对齐原版 ===== */}
        {form.type === 'shadowsocks' ? (
          <>
            <Col span={24}>
              <Form.Item label="节点地址">
                <Input value={form.host} onChange={(event) => set('host', event.target.value)} placeholder="地址或IP" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="连接端口">
                <Input value={String(form.port)} onChange={(event) => set('port', event.target.value)} placeholder="用户连接端口" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="服务端口">
                <InputNumber
                  style={{ width: '100%' }}
                  value={form.server_port === '' ? null : Number(form.server_port)}
                  onChange={(value) => set('server_port', value ?? '')}
                  placeholder="服务端开放端口"
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="加密算法">
                <Input value={form.cipher} onChange={(event) => set('cipher', event.target.value)} placeholder="aes-256-gcm" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="混淆">
                <Input value={form.obfs} onChange={(event) => set('obfs', event.target.value)} placeholder="留空不启用" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="混淆密码">
                <Input value={form.obfs_password} onChange={(event) => set('obfs_password', event.target.value)} placeholder="可选" />
              </Form.Item>
            </Col>
          </>
        ) : null}

        {form.type === 'vmess' ? (
          <>
            <Col span={24}>
              <Form.Item label="节点地址">
                <Input value={form.host} onChange={(event) => set('host', event.target.value)} placeholder="地址或IP" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="TLS 配置">
                <Switch size="small" checked={form.tls === 1} onChange={(checked) => set('tls', checked ? 1 : 0)} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="连接端口">
                <Input value={String(form.port)} onChange={(event) => set('port', event.target.value)} placeholder="用户连接端口" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="服务端口">
                <InputNumber
                  style={{ width: '100%' }}
                  value={form.server_port === '' ? null : Number(form.server_port)}
                  onChange={(value) => set('server_port', value ?? '')}
                  placeholder="服务端开放端口"
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="传输协议">
                <Select value={form.network} options={NETWORK_OPTIONS} onChange={(value) => set('network', value)} />
              </Form.Item>
            </Col>
          </>
        ) : null}

        {form.type === 'trojan' ? (
          <>
            <Col span={24}>
              <Form.Item label="节点地址">
                <Input value={form.host} onChange={(event) => set('host', event.target.value)} placeholder="地址或IP" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item label="连接端口">
                <Input value={String(form.port)} onChange={(event) => set('port', event.target.value)} placeholder="用户连接端口" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item label="服务端口">
                <InputNumber
                  style={{ width: '100%' }}
                  value={form.server_port === '' ? null : Number(form.server_port)}
                  onChange={(value) => set('server_port', value ?? '')}
                  placeholder="服务端开放端口"
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                label="允许不安全"
                tooltip="使用自签名证书需要允许不安全，用户才可以连接"
              >
                <Select
                  style={{ width: '100%' }}
                  value={form.allow_insecure === 1 ? 1 : 0}
                  options={[{ label: '否', value: 0 }, { label: '是', value: 1 }]}
                  onChange={(value) => set('allow_insecure', Number(value))}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="服务器名称指示(SNI)" tooltip="当节点地址与证书不一致时用于证书验证">
                <Input value={form.server_name} onChange={(event) => set('server_name', event.target.value)} placeholder="可选" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="传输协议">
                <Select value={form.network} options={NETWORK_OPTIONS} onChange={(value) => set('network', value)} />
              </Form.Item>
            </Col>
          </>
        ) : null}

        {form.type === 'tuic' ? (
          <>
            <Col span={24}>
              <Form.Item label="节点地址">
                <Input value={form.host} onChange={(event) => set('host', event.target.value)} placeholder="地址或IP" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item label="连接端口">
                <Input value={String(form.port)} onChange={(event) => set('port', event.target.value)} placeholder="用户连接端口" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item label="服务端口">
                <InputNumber
                  style={{ width: '100%' }}
                  value={form.server_port === '' ? null : Number(form.server_port)}
                  onChange={(value) => set('server_port', value ?? '')}
                  placeholder="服务端开放端口"
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                label="允许不安全"
                tooltip="使用自签名证书需要允许不安全，用户才可以连接"
              >
                <Select
                  style={{ width: '100%' }}
                  value={form.insecure === 1 ? 1 : 0}
                  options={[{ label: '否', value: 0 }, { label: '是', value: 1 }]}
                  onChange={(value) => set('insecure', Number(value))}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="禁用SNI">
                <Switch size="small" checked={form.disable_sni === 1} onChange={(checked) => set('disable_sni', checked ? 1 : 0)} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="数据包中继模式">
                <Select value={form.udp_relay_mode} options={UDP_RELAY_OPTIONS} onChange={(value) => set('udp_relay_mode', value)} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="服务器名称指示(SNI)" tooltip="当节点地址与证书不一致时用于证书验证">
                <Input value={form.server_name} onChange={(event) => set('server_name', event.target.value)} placeholder="可选" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="拥塞控制算法">
                <Select value={form.congestion_control} options={CONGESTION_OPTIONS} onChange={(value) => set('congestion_control', value)} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="客户端启用 0-RTT">
                <Switch size="small" checked={form.zero_rtt_handshake === 1} onChange={(checked) => set('zero_rtt_handshake', checked ? 1 : 0)} />
              </Form.Item>
            </Col>
          </>
        ) : null}

        {form.type === 'hysteria' ? (
          <>
            <Col span={24}>
              <Form.Item label="HYSTERIA版本">
                <Select
                  value={Number(form.version) === 2 ? 2 : 1}
                  onChange={(value) => set('version', Number(value))}
                  options={[
                    { label: 'v1', value: 1 },
                    { label: 'v2', value: 2 },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="节点地址">
                <Input value={form.host} onChange={(event) => set('host', event.target.value)} placeholder="地址或IP" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item label="连接端口">
                <Input value={String(form.port)} onChange={(event) => set('port', event.target.value)} placeholder="用户连接端口" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item label="服务端口">
                <InputNumber
                  style={{ width: '100%' }}
                  value={form.server_port === '' ? null : Number(form.server_port)}
                  onChange={(value) => set('server_port', value ?? '')}
                  placeholder="服务端开放端口"
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                label="允许不安全"
                tooltip="使用自签名证书需要允许不安全，用户才可以连接"
              >
                <Select
                  style={{ width: '100%' }}
                  value={form.insecure === 1 ? 1 : 0}
                  options={[{ label: '否', value: 0 }, { label: '是', value: 1 }]}
                  onChange={(value) => set('insecure', Number(value))}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="服务器名称指示(SNI)" tooltip="当节点地址与证书不一致时用于证书验证">
                <Input value={form.server_name} onChange={(event) => set('server_name', event.target.value)} placeholder="可选" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="混淆方式obfs">
                <Input value={form.obfs} onChange={(event) => set('obfs', event.target.value)} placeholder="可选" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="混淆密码obfsParam">
                <Input value={form.obfs_password} onChange={(event) => set('obfs_password', event.target.value)} placeholder="可选" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="上行带宽" tooltip="服务端发送带宽，留空或填 0 使用 BBR">
                <InputNumber style={{ width: '100%' }} min={0} value={form.up_mbps} onChange={(value) => set('up_mbps', value)} placeholder="Mbps" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="下行带宽" tooltip="服务端接收带宽，留空或填 0 使用 BBR">
                <InputNumber style={{ width: '100%' }} min={0} value={form.down_mbps} onChange={(value) => set('down_mbps', value)} placeholder="Mbps" />
              </Form.Item>
            </Col>
          </>
        ) : null}

        {form.type === 'vless' ? (
          <>
            <Col span={24}>
              <Form.Item label="节点地址">
                <Input value={form.host} onChange={(event) => set('host', event.target.value)} placeholder="地址或IP" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="安全性">
                <Select value={String(form.tls)} options={TLS_OPTIONS} onChange={(value) => set('tls', Number(value))} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="连接端口">
                <Input value={String(form.port)} onChange={(event) => set('port', event.target.value)} placeholder="用户连接端口" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="服务端口">
                <InputNumber
                  style={{ width: '100%' }}
                  value={form.server_port === '' ? null : Number(form.server_port)}
                  onChange={(value) => set('server_port', value ?? '')}
                  placeholder="服务端开放端口"
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="传输协议">
                <Select value={form.network} options={NETWORK_OPTIONS} onChange={(value) => set('network', value)} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="加密方式">
                <Input value={form.encryption} onChange={(event) => set('encryption', event.target.value)} placeholder="none" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="XTLS流控算法">
                <Select value={form.flow} options={FLOW_OPTIONS} onChange={(value) => set('flow', value)} />
              </Form.Item>
            </Col>
          </>
        ) : null}

        {form.type === 'anytls' ? (
          <>
            <Col span={24}>
              <Form.Item label="节点地址">
                <Input value={form.host} onChange={(event) => set('host', event.target.value)} placeholder="地址或IP" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item label="连接端口">
                <Input value={String(form.port)} onChange={(event) => set('port', event.target.value)} placeholder="用户连接端口" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item label="服务端口">
                <InputNumber
                  style={{ width: '100%' }}
                  value={form.server_port === '' ? null : Number(form.server_port)}
                  onChange={(value) => set('server_port', value ?? '')}
                  placeholder="服务端开放端口"
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                label="允许不安全"
                tooltip="使用自签名证书需要允许不安全，用户才可以连接"
              >
                <Select
                  style={{ width: '100%' }}
                  value={form.insecure === 1 ? 1 : 0}
                  options={[{ label: '否', value: 0 }, { label: '是', value: 1 }]}
                  onChange={(value) => set('insecure', Number(value))}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="服务器名称指示(SNI)" tooltip="当节点地址与证书不一致时用于证书验证">
                <Input value={form.server_name} onChange={(event) => set('server_name', event.target.value)} placeholder="可选" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="编辑填充方案">
                <Input value={form.padding_scheme} onChange={(event) => set('padding_scheme', event.target.value)} placeholder="Padding Scheme，可选" />
              </Form.Item>
            </Col>
          </>
        ) : null}

        {form.type === 'v2node' ? (
          <>
            <Col xs={24} sm={12}>
              <Form.Item label="连接地址">
                <Input value={form.host} onChange={(event) => set('host', event.target.value)} placeholder="地址或IP" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="监听地址">
                <Input value={form.listen_ip} onChange={(event) => set('listen_ip', event.target.value)} placeholder="默认为 0.0.0.0" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item label="连接端口">
                <Input value={String(form.port)} onChange={(event) => set('port', event.target.value)} placeholder="用户连接端口" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item label="服务端口">
                <InputNumber
                  style={{ width: '100%' }}
                  value={form.server_port === '' ? null : Number(form.server_port)}
                  onChange={(value) => set('server_port', value ?? '')}
                  placeholder="服务端开放端口"
                />
              </Form.Item>
            </Col>
<Col xs={24} sm={8}>
              <Form.Item label="允许不安全" tooltip="使用自签名证书需要允许不安全，用户才可以连接">
                <Select
                  style={{ width: '100%' }}
                  value={form.insecure === 1 ? 1 : 0}
                  options={[{ label: '否', value: 0 }, { label: '是', value: 1 }]}
                  onChange={(value) => set('insecure', Number(value))}
                />
              </Form.Item>
            </Col>
          
            <Col span={24}>
              <Form.Item label="节点协议">
                <Select value={form.protocol} options={V2NODE_PROTOCOL_OPTIONS} onChange={(value) => set('protocol', value)} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="安全性">
                <Select value={String(form.tls)} options={TLS_OPTIONS} onChange={(value) => set('tls', Number(value))} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="传输协议">
                <Select value={form.network} options={NETWORK_OPTIONS} onChange={(value) => set('network', value)} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="信任的XFF头部(获取真实IP)">
                <Input
                  value={form.trusted_x_forwarded_for}
                  onChange={(event) => set('trusted_x_forwarded_for', event.target.value)}
                  placeholder="逗号分隔，例如 10.0.0.0/8, 192.168.0.0/16"
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="混淆方式obfs">
                <Input value={form.obfs} onChange={(event) => set('obfs', event.target.value)} placeholder="可选" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="混淆密码obfs_password">
                <Input value={form.obfs_password} onChange={(event) => set('obfs_password', event.target.value)} placeholder="可选" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="上行带宽" tooltip="服务端发送带宽，留空或填 0 使用 BBR">
                <InputNumber style={{ width: '100%' }} min={0} value={form.up_mbps} onChange={(value) => set('up_mbps', value)} placeholder="Mbps" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="下行带宽" tooltip="服务端接收带宽，留空或填 0 使用 BBR">
                <InputNumber style={{ width: '100%' }} min={0} value={form.down_mbps} onChange={(value) => set('down_mbps', value)} placeholder="Mbps" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="禁用SNI">
                <Switch size="small" checked={form.disable_sni === 1} onChange={(checked) => set('disable_sni', checked ? 1 : 0)} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="数据包中继模式">
                <Select value={form.udp_relay_mode} options={UDP_RELAY_OPTIONS} onChange={(value) => set('udp_relay_mode', value)} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="拥塞控制算法">
                <Select value={form.congestion_control} options={CONGESTION_OPTIONS} onChange={(value) => set('congestion_control', value)} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="客户端启用 0-RTT">
                <Switch size="small" checked={form.zero_rtt_handshake === 1} onChange={(checked) => set('zero_rtt_handshake', checked ? 1 : 0)} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="加密算法">
                <Input value={form.cipher} onChange={(event) => set('cipher', event.target.value)} placeholder="aes-256-gcm" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="加密方式">
                <Input value={form.encryption} onChange={(event) => set('encryption', event.target.value)} placeholder="none" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="XTLS流控算法">
                <Select value={form.flow} options={FLOW_OPTIONS} onChange={(value) => set('flow', value)} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="填充方案Padding Scheme">
                <Input value={form.padding_scheme} onChange={(event) => set('padding_scheme', event.target.value)} placeholder="可选" />
              </Form.Item>
            </Col>
            </>
        ) : null}

        <Col span={24}>
          <Form.Item label="父节点">
            <Select
              value={form.parent_id ? String(form.parent_id) : 'none'}
              options={parentOptions}
              onChange={(value) => set('parent_id', value === 'none' ? null : Number(value))}
            />
          </Form.Item>
        </Col>
        <Col span={24}>
          <Form.Item label="路由组">
            <Select
              mode="multiple"
              value={form.route_id}
              placeholder="请选择路由组"
              options={routes.map((route) => ({ label: route.remarks || `路由 #${route.id}`, value: route.id }))}
              onChange={(values: number[]) => set('route_id', values.map(Number))}
            />
          </Form.Item>
        </Col>
        {form.type === 'v2node' && node?.install_command ? (
          <Col span={24}>
            <Flex justify="space-between" align="center" style={{ marginBottom: 6 }}>
              <Typography.Text strong>一键安装指令</Typography.Text>
              <Button
                size="small"
                icon={
                  copiedKey === 'install-command' ? (
                    <CheckOutlined style={{ color: 'var(--v2-primary)' }} />
                  ) : (
                    <CopyOutlined />
                  )
                }
                onClick={() => void copyInstallCommand()}
              >
                {copiedKey === 'install-command' ? '已复制' : '复制'}
              </Button>
            </Flex>
            <Input.TextArea
              rows={3}
              readOnly
              value={String(node.install_command)}
              style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12 }}
            />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              指令包含通讯密钥，请勿外泄。
            </Typography.Text>
          </Col>
        ) : null}
      </Row>

      {jsonFields.length ? (
        <>
          <Divider titlePlacement="start" plain>
            高级配置（JSON）
          </Divider>
          {jsonFields.map((field) => (
            <Form.Item key={field.key} label={field.label}>
              <Input.TextArea
                rows={4}
                value={String(form[field.key] ?? '')}
                onChange={(event) => set(field.key, event.target.value as never)}
                placeholder="{}"
                style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12 }}
              />
            </Form.Item>
          ))}
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            留空表示不提交该字段；填写时必须是合法 JSON，否则保存会被阻止。
          </Typography.Text>
        </>
      ) : null}
      </Form>
    </Drawer>
  )
}

const NODES_COLUMN_OPTIONS: TableColumnOption[] = [
  { key: 'id', label: '节点ID' },
  { key: 'show', label: '显隐' },
  { key: 'name', label: '节点名称' },
  { key: 'address', label: '地址' },
  { key: 'online', label: '人数' },
  { key: 'rate', label: '倍率' },
  { key: 'group', label: '权限组' },
]

export default function NodesPage() {
  const tablePrefs = useTablePrefs('nodes', NODES_COLUMN_OPTIONS)
  const isMobile = useIsMobile()
  const { message, modal } = AntdApp.useApp()

  const [nodes, setNodes] = useState<ServerNode[]>([])
  const [groups, setGroups] = useState<ServerGroup[]>([])
  const [routes, setRoutes] = useState<ServerRoute[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { pendingIds, isPending, setPending } = usePendingIds<string>()
  const { copiedKey, markCopied } = useCopyFeedback<string>()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialParams = useRef<URLSearchParams | null>(null)
  if (!initialParams.current) initialParams.current = new URLSearchParams(searchParams)
  const initial = initialParams.current
  const initialPageSize = Number(initial.get('page_size'))
  const initialShow = initial.get('show')
  const initialSortRaw = initial.get('online_sort')

  const [search, setSearch] = useState(initial.get('q') ?? '')
  const [typeFilter, setTypeFilter] = useState<string>(initial.get('type') ?? 'all')
  const [showFilter, setShowFilter] = useState<'all' | '0' | '1'>(
    initialShow === '0' || initialShow === '1' ? initialShow : 'all',
  )
  const [groupFilter, setGroupFilter] = useState<string>(initial.get('group') ?? 'all')
  const [onlineSort, setOnlineSort] = useState<'ascend' | 'descend' | null>(
    initialSortRaw === 'ascend' || initialSortRaw === 'descend' ? initialSortRaw : null,
  )
  const [page, setPage] = useState(() => Math.max(1, Number(initial.get('page')) || 1))
  const [pageSize, setPageSize] = useState(() => {
    if ([10, 50, 100, 500].includes(initialPageSize)) return initialPageSize
    try {
      const stored = Number(localStorage.getItem('server_manage_page_size'))
      if ([10, 50, 100, 500].includes(stored)) return stored
    } catch {
      // 忽略存储异常
    }
    return 10
  })

  const patchQuery = useCallback(
    (updates: Record<string, string | number | null | undefined>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [key, value] of Object.entries(updates)) {
            if (value === null || value === undefined || value === '') next.delete(key)
            else next.set(key, String(value))
          }
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const [formOpen, setFormOpen] = useState(false)
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create')
  const [formType, setFormType] = useState<ServerProtocol>('trojan')
  const [editingNode, setEditingNode] = useState<ServerNode | null>(null)

  // 排序模式
  const [sorting, setSorting] = useState(false)
  const [sortItems, setSortItems] = useState<ServerNode[]>([])
  const [sortQuery, setSortQuery] = useState('')
  const [sortDirty, setSortDirty] = useState(false)
  const [savingSort, setSavingSort] = useState(false)
  const [dragKey, setDragKey] = useState<string | null>(null)
  const [overKey, setOverKey] = useState<string | null>(null)

  const loadNodes = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setNodes(await fetchNodes())
    } catch (err) {
      setError(errorMessage(err) || '节点列表加载失败')
      setNodes([])
    } finally {
      setLoading(false)
    }
  }, [])

  const load = useCallback(async (force = false) => {
    setLoading(true)
    setError('')
    try {
      const [nodeList, groupList, routeList] = await Promise.all([
        fetchNodes(),
        fetchGroups({ force }).catch(() => []),
        fetchRoutes({ force }).catch(() => []),
      ])
      setNodes(nodeList)
      setGroups(groupList)
      setRoutes(routeList)
    } catch (err) {
      setError(errorMessage(err) || '节点列表加载失败')
      setNodes([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const filtersInitializedRef = useRef(false)
  useEffect(() => {
    if (!filtersInitializedRef.current) {
      filtersInitializedRef.current = true
      return
    }
    setPage(1)
  }, [search, typeFilter, showFilter, groupFilter])

  useEffect(() => {
    patchQuery({
      q: search.trim() || null,
      type: typeFilter === 'all' ? null : typeFilter,
      show: showFilter === 'all' ? null : showFilter,
      group: groupFilter === 'all' ? null : groupFilter,
      online_sort: onlineSort,
      page: page === 1 ? null : page,
      page_size: pageSize === 10 ? null : pageSize,
    })
  }, [search, typeFilter, showFilter, groupFilter, onlineSort, page, pageSize, patchQuery])

  useEffect(() => {
    if (!sorting || !sortDirty) return
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [sorting, sortDirty])

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    const list = nodes.filter((node) => {
      const normalizedType = normalizeType(String(node.type))
      if (typeFilter !== 'all' && normalizedType !== typeFilter) return false
      if (showFilter !== 'all' && Number(node.show) !== Number(showFilter)) return false
      if (groupFilter !== 'all' && !(node.group_id || []).map(Number).includes(Number(groupFilter))) {
        return false
      }
      if (!keyword) return true
      const haystack = `${node.name} ${node.host} ${node.type} ${(node.tags || []).join(' ')}`.toLowerCase()
      return haystack.includes(keyword)
    })
    return list
  }, [nodes, search, typeFilter, showFilter, groupFilter])

  const sortedFiltered = useMemo(() => {
    if (!onlineSort) return filtered
    return [...filtered].sort((a, b) => {
      const diff = Number(a.online || 0) - Number(b.online || 0)
      return onlineSort === 'ascend' ? diff : -diff
    })
  }, [filtered, onlineSort])

  const totalPages = Math.max(1, Math.ceil(sortedFiltered.length / pageSize))
  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const pagedNodes = sortedFiltered.slice((page - 1) * pageSize, page * pageSize)
  const handlePageChange = (nextPage: number, nextSize: number) => {
    if (nextSize !== pageSize) {
      setPageSize(nextSize)
      setPage(1)
      try {
        localStorage.setItem('server_manage_page_size', String(nextSize))
      } catch {
        // 忽略存储异常
      }
    } else {
      setPage(nextPage)
    }
  }
  const onlineCount = nodes.filter((node) => Number(node.available_status) === 2).length
  const groupMap = useMemo(() => new Map(groups.map((group) => [group.id, group.name])), [groups])

  const openCreate = (type: ServerProtocol) => {
    setFormType(type)
    setFormMode('create')
    setEditingNode(null)
    setFormOpen(true)
  }

  const openEdit = (node: ServerNode) => {
    setFormType(normalizeType(String(node.type)))
    setFormMode('edit')
    setEditingNode(node)
    setFormOpen(true)
  }

  const handleCopy = async (node: ServerNode) => {
    try {
      await copyNode(node.type, node.id)
      message.success('节点已复制')
      await loadNodes()
    } catch (err) {
      message.error(errorMessage(err) || '复制失败')
    }
  }

  const askDelete = (node: ServerNode) => {
    modal.confirm({
      title: '删除节点？',
      content: `将删除「${node.name}」（${protocolLabel(node.type)}）。此操作不可撤销。`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await dropNode(node.type, node.id)
          message.success('节点已删除')
          await loadNodes()
        } catch (err) {
          message.error(errorMessage(err) || '删除失败')
        }
      },
    })
  }

  const toggleShow = async (node: ServerNode, show: boolean) => {
    const key = `${node.type}:${node.id}`
    if (isPending(key)) return
    setPending(key, true)
    try {
      await updateNodeShow(node.type, node.id, show ? 1 : 0)
      setNodes((list) =>
        list.map((item) =>
          item.id === node.id && item.type === node.type ? { ...item, show: show ? 1 : 0 } : item,
        ),
      )
      message.success(show ? '节点已显示' : '节点已隐藏')
    } catch (err) {
      message.error(errorMessage(err) || '操作失败')
    } finally {
      setPending(key, false)
    }
  }

  // ===== 排序模式 =====
  const startSorting = () => {
    setSortItems([...nodes])
    setSortQuery('')
    setSortDirty(false)
    setDragKey(null)
    setOverKey(null)
    setSorting(true)
  }

  const cancelSorting = () => {
    setSorting(false)
    setSortItems([])
    setSortQuery('')
    setSortDirty(false)
    setDragKey(null)
    setOverKey(null)
  }

  const visibleSortItems = useMemo(() => {
    const keyword = sortQuery.trim().toLowerCase()
    if (!keyword) return sortItems
    return sortItems.filter((node) => {
      const text = [node.name, node.host, node.port, protocolLabel(node.type), ...(node.tags || [])]
        .join(' ')
        .toLowerCase()
      return text.includes(keyword)
    })
  }, [sortItems, sortQuery])

  const dropSortAt = (target: ServerNode) => {
    if (savingSort) {
      setDragKey(null)
      setOverKey(null)
      return
    }
    if (!dragKey || dragKey === nodeKey(target)) {
      setDragKey(null)
      setOverKey(null)
      return
    }
    const sourceIndex = sortItems.findIndex((node) => nodeKey(node) === dragKey)
    const targetIndex = sortItems.findIndex((node) => nodeKey(node) === nodeKey(target))
    if (sourceIndex === -1 || targetIndex === -1) {
      setDragKey(null)
      setOverKey(null)
      return
    }
    const list = [...sortItems]
    const [moved] = list.splice(sourceIndex, 1)
    const nextTargetIndex = list.findIndex((node) => nodeKey(node) === nodeKey(target))
    list.splice(nextTargetIndex + (sourceIndex < targetIndex ? 1 : 0), 0, moved)
    setSortItems(list)
    setSortDirty(true)
    setDragKey(null)
    setOverKey(null)
  }

  const moveSortItem = (node: ServerNode, direction: -1 | 1) => {
    if (savingSort) return
    const visible = visibleSortItems
    const index = visible.findIndex((item) => nodeKey(item) === nodeKey(node))
    const target = visible[index + direction]
    if (!target) return
    const list = [...sortItems]
    const from = list.findIndex((item) => nodeKey(item) === nodeKey(node))
    const to = list.findIndex((item) => nodeKey(item) === nodeKey(target))
    if (from === -1 || to === -1) return
    ;[list[from], list[to]] = [list[to], list[from]]
    setSortItems(list)
    setSortDirty(true)
  }

  const saveSorting = async () => {
    if (!sortItems.length) {
      await loadNodes()
      cancelSorting()
      return
    }
    setSavingSort(true)
    try {
      const sortMap = new Map(sortItems.map((node, index) => [nodeKey(node), index + 1]))
      const grouped: Partial<Record<ServerProtocol, Array<{ id: number; sort: number }>>> = {}
      for (const node of sortItems) {
        const type = protocolEndpoint(node.type)
        const entries = grouped[type] ?? []
        entries.push({ id: node.id, sort: sortMap.get(nodeKey(node))! })
        grouped[type] = entries
      }
      await sortNodes(grouped)
      await loadNodes()
      setSorting(false)
      setSortItems([])
      setSortDirty(false)
      message.success('节点排序已保存')
    } catch (err) {
      message.error(errorMessage(err) || '排序保存失败')
    } finally {
      setSavingSort(false)
    }
  }

  const resetFilters = () => {
    setSearch('')
    setTypeFilter('all')
    setShowFilter('all')
    setGroupFilter('all')
    setOnlineSort(null)
  }

  const actionItems = (): MenuProps['items'] => [
    { key: 'edit', icon: <EditOutlined />, label: '编辑' },
    { key: 'copy', icon: <CopyOutlined />, label: '复制' },
    { type: 'divider' },
    { key: 'remove', icon: <DeleteOutlined />, label: '删除', danger: true },
  ]

  const columns: TableColumnsType<ServerNode> = [
    {
      title: '节点ID',
      key: 'id',
      width: 92,
      render: (_, node) => (
        <Tooltip title={`协议：${protocolLabel(node.type)}`}>
          <Tag
            color={protocolTagColor(String(node.type))}
            className="v2-proto-id"
            style={{ marginInlineEnd: 0 }}
          >
            {node.parent_id ? `${node.id} → ${node.parent_id}` : node.id}
          </Tag>
        </Tooltip>
      ),
    },
    {
      title: '显隐',
      key: 'show',
      width: 70,
      render: (_, node) => (
        <Switch
          size="small"
          checked={Number(node.show) === 1}
          loading={pendingIds.has(`${node.type}:${node.id}`)}
          onClick={(_, event) => event.stopPropagation()}
          onChange={(checked) => void toggleShow(node, checked)}
        />
      ),
    },
    {
      title: (
        <Tooltip
          title={
            <div>
              <span className="v2-node-status is-offline" /> 未运行
              <br />
              <span className="v2-node-status is-warning" /> 无人使用或服务端上报异常
              <br />
              <span className="v2-node-status is-online" /> 运行正常
            </div>
          }
        >
          <span>
            节点 <QuestionCircleOutlined />
          </span>
        </Tooltip>
      ),
      key: 'name',
      width: 200,
      render: (_, node) => {
        const status = NODE_STATUS_META[Number(node.available_status)] || {
          label: '状态未知',
          className: '',
        }
        return (
          <Flex align="center" gap={8}>
            <Tooltip title={status.label}>
              <span className={`v2-node-status ${status.className}`} aria-hidden="true" />
            </Tooltip>
            <Button
              type="text"
              size="small"
              className="v2-node-name-btn"
              title={node.name}
              style={{
                display: 'block',
                height: 'auto',
                maxWidth: 166,
                padding: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontWeight: 600,
              }}
              onClick={(event) => {
                event.stopPropagation()
                openEdit(node)
              }}
            >
              {node.name}
            </Button>
          </Flex>
        )
      },
    },
    {
      title: '地址',
      key: 'address',
      width: 210,
      render: (_, node) => {
        const copied = copiedKey === nodeKey(node)
        const address = `${node.host}:${node.port}`
        return (
          <button
            type="button"
            className="v2-node-address-btn"
            title={copied ? '节点地址已复制' : `${address}（点击复制）`}
            aria-label={copied ? `节点地址已复制 ${address}` : `复制节点地址 ${address}`}
            onClick={async (event) => {
              event.stopPropagation()
              try {
                await copyText(node.host)
                markCopied(nodeKey(node))
                message.success('节点地址已复制')
              } catch {
                message.error('复制失败')
              }
            }}
          >
            <span className="v2-mono v2-node-address-text">{address}</span>
            {copied ? (
              <CheckOutlined
                style={{ marginLeft: 4, fontSize: 11, color: 'var(--v2-primary)', flexShrink: 0 }}
              />
            ) : null}
          </button>
        )
      },
    },
    {
      title: (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          人数
          <Tooltip title="根据服务端上报频率而定">
            <QuestionCircleOutlined style={{ cursor: 'help' }} />
          </Tooltip>
        </span>
      ),
      dataIndex: 'online',
      key: 'online',
      width: 90,
      sorter: (a, b) => Number(a.online || 0) - Number(b.online || 0),
      sortOrder: onlineSort,
      showSorterTooltip: { target: 'sorter-icon' },
      render: (value: number | string | null) => (
        <span className="v2-num-cell" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <UserOutlined /> {value ?? 0}
        </span>
      ),
    },
    {
      title: (
        <Tooltip title="使用的流量将乘以倍率进行扣除">
          <span>
            倍率 <QuestionCircleOutlined />
          </span>
        </Tooltip>
      ),
      dataIndex: 'rate',
      width: 84,
      render: (value: number | string) => (
        <Tag style={{ minWidth: 56, marginInlineEnd: 0, textAlign: 'center' }}>{value} x</Tag>
      ),
    },
    {
      title: '权限组',
      key: 'group',
      width: 156,
      render: (_, node) => {
        const ids = (node.group_id || []).map(Number)
        if (!ids.length) return null
        return (
          <Flex wrap gap={4}>
            {ids.map((id) => (
              <Tag key={id} style={{ marginInlineEnd: 0 }}>
                {groupMap.get(id) || `#${id}`}
              </Tag>
            ))}
          </Flex>
        )
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 68,
      align: 'right',
      fixed: 'right',
      render: (_, node) => (
        <RowActions
          items={actionItems()}
          onAction={(key) => {
            if (key === 'edit') openEdit(node)
            if (key === 'copy') void handleCopy(node)
            if (key === 'remove') askDelete(node)
          }}
          label={`${node.name} 更多操作`}
        />
      ),
    },
  ]

  const addMenuItems: MenuProps['items'] = [
    { key: 'label', label: '选择协议', disabled: true },
    ...PROTOCOL_OPTIONS.map((protocol) => ({
      key: protocol.value,
      label: <ProtocolTag type={protocol.value} label={protocol.label} />,
    })),
  ]

  return (
    <div>
      {sorting ? (
        <div className="v2-block">
          <div className="v2-block-toolbar">
            <div>
              <strong>拖动节点调整排序</strong>
              <div style={{ color: 'var(--v2-text-tertiary)', fontSize: 12 }}>
                按当前顺序保存，跨协议使用统一序号；移动端可用上下按钮。
              </div>
            </div>
            <div className="v2-block-toolbar-right">
              <Input
                allowClear
                prefix={<SearchOutlined />}
                placeholder="搜索节点名称 / 主机 / 标签"
                value={sortQuery}
                onChange={(event) => setSortQuery(event.target.value)}
                style={{ width: 220 }}
              />
              <span style={{ color: 'var(--v2-text-tertiary)', fontSize: 12 }}>
                {visibleSortItems.length} / {sortItems.length} 个节点
              </span>
              <Button disabled={savingSort} onClick={cancelSorting}>
                取消排序
              </Button>
              <Button type="primary" icon={<SaveOutlined />} loading={savingSort} onClick={() => void saveSorting()}>
                保存排序
              </Button>
            </div>
          </div>
          <div style={{ maxHeight: 'calc(100vh - 19rem)', overflowY: 'auto' }}>
            {visibleSortItems.length ? (
              visibleSortItems.map((node, index) => (
                <div
                  key={nodeKey(node)}
                  draggable={!savingSort}
                  onDragStart={(event) => {
                    if (savingSort) return
                    setDragKey(nodeKey(node))
                    setOverKey(nodeKey(node))
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData('text/plain', nodeKey(node))
                  }}
                  onDragOver={(event) => {
                    event.preventDefault()
                    setOverKey(nodeKey(node))
                  }}
                  onDrop={(event) => {
                    event.preventDefault()
                    dropSortAt(node)
                  }}
                  onDragEnd={() => {
                    setDragKey(null)
                    setOverKey(null)
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 16px',
                    borderBottom: '1px solid var(--v2-border)',
                    cursor: 'grab',
                    background:
                      dragKey && overKey === nodeKey(node) && dragKey !== nodeKey(node)
                        ? 'var(--v2-primary-tint)'
                        : undefined,
                  }}
                >
                  <HolderOutlined style={{ color: 'var(--v2-text-tertiary)' }} />
                  <span
                    style={{
                      minWidth: 26,
                      height: 24,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'var(--v2-fill-hover)',
                      borderRadius: 3,
                      fontSize: 12,
                    }}
                  >
                    {index + 1}
                  </span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <Typography.Text strong ellipsis style={{ display: 'block' }}>
                      {node.name}
                    </Typography.Text>
                    <Typography.Text type="secondary" ellipsis style={{ fontSize: 12 }}>
                      {protocolLabel(node.type)} · {node.parent_id ? `${node.id} => ${node.parent_id}` : `#${node.id}`} · {node.host}:{node.port}
                    </Typography.Text>
                  </div>
                  <Flex gap={4}>
                    <Button
                      size="small"
                      icon={<ArrowUpOutlined />}
                      aria-label={`上移 ${node.name}`}
                      disabled={index === 0 || savingSort}
                      onClick={() => moveSortItem(node, -1)}
                    />
                    <Button
                      size="small"
                      icon={<ArrowDownOutlined />}
                      aria-label={`下移 ${node.name}`}
                      disabled={index === visibleSortItems.length - 1 || savingSort}
                      onClick={() => moveSortItem(node, 1)}
                    />
                  </Flex>
                </div>
              ))
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={sortQuery ? '没有匹配的节点' : '暂无节点'}
                style={{ paddingBlock: 48 }}
              />
            )}
          </div>
        </div>
      ) : (
        <div className="v2-block">
          <div className="v2-block-toolbar v2-node-toolbar">
            <Dropdown
              trigger={['click']}
              menu={{
                items: addMenuItems,
                onClick: ({ key }) => {
                  if (key !== 'label') openCreate(key as ServerProtocol)
                },
              }}
            >
              <Button type="primary" icon={<PlusOutlined />} className="v2-node-create-btn">
                新建节点 <DownOutlined />
              </Button>
            </Dropdown>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              className="v2-node-search-input"
              placeholder="输入任意关键字搜索"
              aria-label="搜索节点"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              style={{ width: isMobile ? undefined : 200 }}
            />
            <Select
              value={typeFilter}
              onChange={setTypeFilter}
              className="v2-node-filter-select"
              style={{ width: isMobile ? undefined : 160 }}
              aria-label="按协议筛选"
              options={[
                { label: '全部协议', value: 'all' },
                ...PROTOCOL_OPTIONS.map((protocol) => ({
                  label: <ProtocolTag type={protocol.value} label={protocol.label} />,
                  value: protocol.value,
                })),
              ]}
            />
            <Select
              value={showFilter}
              onChange={(value) => setShowFilter(value)}
              className="v2-node-filter-select"
              style={{ width: isMobile ? undefined : 110 }}
              aria-label="按显示状态筛选"
              options={[
                { label: '全部显示', value: 'all' },
                { label: '显示', value: '1' },
                { label: '隐藏', value: '0' },
              ]}
            />
            <Select
              value={groupFilter}
              onChange={setGroupFilter}
              className="v2-node-filter-select"
              style={{ width: isMobile ? undefined : 140 }}
              aria-label="按权限组筛选"
              options={[
                { label: '全部权限组', value: 'all' },
                ...groups.map((group) => ({ label: group.name, value: String(group.id) })),
              ]}
            />
            <Button onClick={resetFilters} className="v2-node-reset-btn">
              重置
            </Button>
            <div className="v2-block-toolbar-right">
            {isMobile ? null : (
              <TableSettings
                columns={NODES_COLUMN_OPTIONS}
                hiddenKeys={tablePrefs.hiddenKeys}
                density={tablePrefs.density}
                onToggleColumn={tablePrefs.toggleColumn}
                onDensityChange={tablePrefs.setDensity}
                onReset={tablePrefs.reset}
              />
            )}
              <Button icon={<HolderOutlined />} disabled={loading || !nodes.length} onClick={startSorting}>
                编辑排序
              </Button>
              <RefreshButton loading={loading} onClick={() => void load(true)} />
            </div>
          </div>

          {error ? <div className="v2-alert v2-alert-danger v2-block-alert">{error}</div> : null}

          {loading && !nodes.length ? (
            <TableSkeleton rows={6} />
          ) : (
            <>
              <div style={{ padding: '12px 16px', fontSize: 12, color: 'var(--v2-text-tertiary)' }}>
                共 {nodes.length} 个节点{sortedFiltered.length !== nodes.length ? `，筛选后 ${sortedFiltered.length} 个` : ''} · {onlineCount} 在线
              </div>

              {isMobile ? (
                <MobileCardList busy={loading}>
                  {pagedNodes.length ? (
                    pagedNodes.map((node) => {
                      const status = NODE_STATUS_META[Number(node.available_status)] || {
                        label: '状态未知',
                        className: '',
                      }
                      const copied = copiedKey === nodeKey(node)
                      const address = `${node.host}:${node.port}`
                      const groupIds = (node.group_id || []).map(Number)
                      return (
                        <div key={nodeKey(node)} className="v2-mobile-card">
                          <div className="v2-mobile-card-head">
                            <Tooltip title={status.label}>
                              <span className={`v2-node-status ${status.className}`} aria-hidden="true" />
                            </Tooltip>
                            <button
                              type="button"
                              className="v2-subject-link v2-mobile-card-title"
                              title={node.name}
                              onClick={() => openEdit(node)}
                            >
                              {node.name}
                            </button>
                            <Switch
                              size="small"
                              checked={Number(node.show) === 1}
                              loading={pendingIds.has(`${node.type}:${node.id}`)}
                              onChange={(checked) => void toggleShow(node, checked)}
                              aria-label={`${node.name} 显示状态`}
                            />
                          </div>
                          <div className="v2-mobile-card-meta">
                            <ProtocolTag type={String(node.type)} label={protocolLabel(node.type)} />
                            <span className="v2-id-text">
                              #{node.id}
                              {node.parent_id ? ` → ${node.parent_id}` : ''}
                            </span>
                            <button
                              type="button"
                              className="v2-node-address-btn"
                              title={copied ? '节点地址已复制' : `${address}（点击复制）`}
                              aria-label={copied ? `节点地址已复制 ${address}` : `复制节点地址 ${address}`}
                              onClick={async () => {
                                try {
                                  await copyText(node.host)
                                  markCopied(nodeKey(node))
                                  message.success('节点地址已复制')
                                } catch {
                                  message.error('复制失败')
                                }
                              }}
                            >
                              <span className="v2-mono v2-node-address-text">{address}</span>
                              {copied ? (
                                <CheckOutlined
                                  style={{ marginLeft: 4, fontSize: 11, color: 'var(--v2-primary)', flexShrink: 0 }}
                                />
                              ) : null}
                            </button>
                          </div>
                          <div className="v2-mobile-card-grid">
                            <div>
                              <span>在线人数</span>
                              <strong>{node.online ?? 0}</strong>
                            </div>
                            <div>
                              <span>倍率</span>
                              <strong>{String(node.rate)} x</strong>
                            </div>
                            <div className="is-full">
                              <span>权限组</span>
                              {groupIds.length ? (
                                <Flex wrap gap={4}>
                                  {groupIds.map((id) => (
                                    <Tag key={id} style={{ marginInlineEnd: 0 }}>
                                      {groupMap.get(id) || `#${id}`}
                                    </Tag>
                                  ))}
                                </Flex>
                              ) : (
                                <strong>—</strong>
                              )}
                            </div>
                          </div>
                          {node.tags?.length ? (
                            <div className="v2-mobile-card-tags">
                              {node.tags.map((tag) => (
                                <Tag key={tag}>{tag}</Tag>
                              ))}
                            </div>
                          ) : null}
                          <div className="v2-mobile-card-foot">
                            <span className="v2-mobile-card-sub">{status.label}</span>
                            <RowActions
                              items={actionItems()}
                              onAction={(key) => {
                                if (key === 'edit') openEdit(node)
                                if (key === 'copy') void handleCopy(node)
                                if (key === 'remove') askDelete(node)
                              }}
                              label={`${node.name} 更多操作`}
                            />
                          </div>
                        </div>
                      )
                    })
                  ) : (
                    <TableEmpty description="没有找到节点，尝试调整筛选条件或添加新节点" />
                  )}
                  <div className="v2-mobile-pagination">
                    <Pagination
                      size="small"
                      current={page}
                      pageSize={pageSize}
                      total={sortedFiltered.length}
                      showSizeChanger
                      pageSizeOptions={[10, 50, 100, 500]}
                      showTotal={(value) => `共 ${value} 条`}
                      onChange={handlePageChange}
                    />
                  </div>
                </MobileCardList>
              ) : (
              <Table<ServerNode>
                size={tablePrefs.density === 'small' ? 'small' : 'middle'}
                rowKey={(node) => `${node.type}-${node.id}`}
                columns={tablePrefs.filterColumns(columns)}
                dataSource={pagedNodes}
                loading={loading}
                scroll={{ x: 1000 }}
                rowClassName={(record) => (record.parent_id ? 'v2-node-child-row' : '')}
                onChange={(_, __, sorter) => {
                  const next = (Array.isArray(sorter) ? sorter[0] : sorter)?.order ?? null
                  if (next !== onlineSort) {
                    setOnlineSort(next)
                    setPage(1)
                  }
                }}
                locale={{
                  emptyText: <TableEmpty description="没有找到节点，尝试调整筛选条件或添加新节点" />,
                }}
                styles={{ pagination: { root: { margin: '12px 0', padding: '0 16px' } } }}
                pagination={{
                  current: page,
                  pageSize,
                  total: sortedFiltered.length,
                  size: 'small',
                  showSizeChanger: true,
                  pageSizeOptions: [10, 50, 100, 500],
                  showTotal: (value) => `共 ${value} 条`,
                  onChange: handlePageChange,
                }}
              />
              )}
            </>
          )}
        </div>
      )}

      <NodeFormDrawer
        open={formOpen}
        mode={formMode}
        initialType={formType}
        node={editingNode}
        groups={groups}
        routes={routes}
        nodes={nodes}
        onGroupsLoaded={setGroups}
        onClose={() => setFormOpen(false)}
        onSaved={() => void loadNodes()}
      />
    </div>
  )
}

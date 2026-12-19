import type { ServerNode, ServerProtocol } from '@/types/api'

export interface NodeFormState {
  id?: number
  type: ServerProtocol
  name: string
  host: string
  port: string | number
  server_port: string | number
  group_id: number[]
  route_id: number[]
  parent_id: number | null
  tags: string
  rate: number
  show: boolean
  sort: number | null

  protocol: string
  network: string
  tls: number
  server_name: string
  allow_insecure: number
  insecure: number
  cipher: string
  obfs: string
  obfs_password: string
  up_mbps: number | null
  down_mbps: number | null
  version: number | null
  flow: string
  encryption: string
  disable_sni: number
  udp_relay_mode: string
  zero_rtt_handshake: number
  congestion_control: string
  listen_ip: string
  trusted_x_forwarded_for: string
  padding_scheme: string

  networkSettings: string
  tlsSettings: string
  ruleSettings: string
  dnsSettings: string
  network_settings: string
  tls_settings: string
  encryption_settings: string
  obfs_settings: string
}

export function normalizeNodeType(type: string): ServerProtocol {
  return type === 'v2ray' ? 'vmess' : (type as ServerProtocol)
}

export function defaultNodeForm(type: ServerProtocol): NodeFormState {
  return {
    type,
    name: '',
    host: '',
    port: 443,
    server_port: 443,
    group_id: [],
    route_id: [],
    parent_id: null,
    tags: '',
    rate: 1,
    show: false,
    sort: null,

    protocol: 'vmess',
    network: 'tcp',
    tls: 0,
    server_name: '',
    allow_insecure: 0,
    insecure: 0,
    cipher: 'aes-256-gcm',
    obfs: '',
    obfs_password: '',
    up_mbps: null,
    down_mbps: null,
    version: 2,
    flow: '',
    encryption: 'none',
    disable_sni: 0,
    udp_relay_mode: 'native',
    zero_rtt_handshake: 0,
    congestion_control: 'cubic',
    listen_ip: '0.0.0.0',
    trusted_x_forwarded_for: '',
    padding_scheme: '',

    networkSettings: '',
    tlsSettings: '',
    ruleSettings: '',
    dnsSettings: '',
    network_settings: '',
    tls_settings: '',
    encryption_settings: '',
    obfs_settings: '',
  }
}

function jsonText(value: unknown): string {
  if (!value) return ''
  if (typeof value === 'string') {
    try {
      return JSON.stringify(JSON.parse(value), null, 2)
    } catch {
      return value
    }
  }
  return JSON.stringify(value, null, 2)
}

export function nodeToForm(node: ServerNode): NodeFormState {
  const type = normalizeNodeType(String(node.type))
  const base = defaultNodeForm(type)
  return {
    ...base,
    id: node.id,
    type,
    name: node.name || '',
    host: node.host || '',
    port: node.port ?? 443,
    server_port: node.server_port ?? 443,
    group_id: (node.group_id || []).map(Number),
    route_id: (node.route_id || []).map(Number),
    parent_id: node.parent_id ?? null,
    tags: (node.tags || []).join(', '),
    rate: Number(node.rate ?? 1),
    show: Number(node.show) === 1,
    sort: node.sort ?? null,

    protocol: String(node.protocol || 'vmess'),
    network: String(node.network || 'tcp'),
    tls: Number(node.tls ?? 0),
    server_name: String(node.server_name || ''),
    allow_insecure: Number(node.allow_insecure ?? 0),
    insecure: Number(node.insecure ?? 0),
    cipher: String(node.cipher || 'aes-256-gcm'),
    obfs: String(node.obfs || ''),
    obfs_password: String(node.obfs_password || ''),
    up_mbps: node.up_mbps === undefined || node.up_mbps === null ? null : Number(node.up_mbps),
    down_mbps:
      node.down_mbps === undefined || node.down_mbps === null ? null : Number(node.down_mbps),
    version: node.version === undefined || node.version === null ? 2 : Number(node.version),
    flow: String(node.flow || ''),
    encryption: String(node.encryption || 'none'),
    disable_sni: Number(node.disable_sni ?? 0),
    udp_relay_mode: String(node.udp_relay_mode || 'native'),
    zero_rtt_handshake: Number(node.zero_rtt_handshake ?? 0),
    congestion_control: String(node.congestion_control || 'cubic'),
    listen_ip: String(node.listen_ip || '0.0.0.0'),
    trusted_x_forwarded_for: Array.isArray(node.trusted_x_forwarded_for)
      ? (node.trusted_x_forwarded_for as string[]).join(', ')
      : '',
    padding_scheme: String(node.padding_scheme || ''),

    networkSettings: jsonText(node.networkSettings),
    tlsSettings: jsonText(node.tlsSettings),
    ruleSettings: jsonText(node.ruleSettings),
    dnsSettings: jsonText(node.dnsSettings),
    network_settings: jsonText(node.network_settings),
    tls_settings: jsonText(node.tls_settings),
    encryption_settings: jsonText(node.encryption_settings),
    obfs_settings: jsonText(node.obfs_settings),
  }
}

function parseJson(label: string, value: string): unknown {
  if (!value.trim()) return undefined
  try {
    return JSON.parse(value)
  } catch {
    throw new Error(`${label} 不是合法 JSON`)
  }
}

export function buildNodePayload(form: NodeFormState): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    name: form.name.trim(),
    host: form.host.trim(),
    port: form.port,
    server_port: form.server_port,
    group_id: form.group_id.map(Number),
    route_id: form.route_id.length ? form.route_id.map(Number) : null,
    parent_id: form.parent_id || null,
    tags: form.tags
      ? form.tags
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : null,
    rate: form.rate,
    show: form.show ? 1 : 0,
  }
  if (form.id) payload.id = form.id
  if (form.sort !== null && form.sort !== undefined) payload.sort = form.sort

  const assign = (key: string, value: unknown) => {
    if (value !== undefined && value !== '') payload[key] = value
  }

  switch (form.type) {
    case 'shadowsocks':
      assign('cipher', form.cipher || 'aes-256-gcm')
      assign('obfs', form.obfs)
      assign('obfs_password', form.obfs_password)
      assign('obfs_settings', parseJson('obfs_settings', form.obfs_settings))
      break
    case 'vmess':
      assign('tls', form.tls)
      assign('network', form.network)
      assign('networkSettings', parseJson('networkSettings', form.networkSettings))
      assign('tlsSettings', parseJson('tlsSettings', form.tlsSettings))
      assign('ruleSettings', parseJson('ruleSettings', form.ruleSettings))
      assign('dnsSettings', parseJson('dnsSettings', form.dnsSettings))
      break
    case 'trojan':
      assign('network', form.network)
      assign('network_settings', parseJson('network_settings', form.network_settings))
      assign('allow_insecure', form.allow_insecure)
      assign('server_name', form.server_name)
      break
    case 'tuic':
      assign('server_name', form.server_name)
      assign('insecure', form.insecure)
      assign('disable_sni', form.disable_sni)
      assign('udp_relay_mode', form.udp_relay_mode)
      assign('zero_rtt_handshake', form.zero_rtt_handshake)
      assign('congestion_control', form.congestion_control)
      break
    case 'hysteria':
      assign('version', form.version ?? 2)
      assign('up_mbps', form.up_mbps ?? 0)
      assign('down_mbps', form.down_mbps ?? 0)
      assign('server_name', form.server_name)
      assign('insecure', form.insecure)
      assign('obfs', form.obfs)
      assign('obfs_password', form.obfs_password)
      break
    case 'vless':
      assign('tls', form.tls)
      assign('tls_settings', parseJson('tls_settings', form.tls_settings))
      assign('flow', form.flow)
      assign('network', form.network)
      assign('network_settings', parseJson('network_settings', form.network_settings))
      assign('encryption', form.encryption)
      assign('encryption_settings', parseJson('encryption_settings', form.encryption_settings))
      break
    case 'anytls':
      assign('server_name', form.server_name)
      assign('insecure', form.insecure)
      assign('padding_scheme', form.padding_scheme)
      break
    case 'v2node':
      assign('protocol', form.protocol)
      assign('listen_ip', form.listen_ip)
      assign('tls', form.tls)
      assign('tls_settings', parseJson('tls_settings', form.tls_settings))
      assign('flow', form.flow)
      assign('network', form.network)
      assign('network_settings', parseJson('network_settings', form.network_settings))
      assign(
        'trusted_x_forwarded_for',
        form.trusted_x_forwarded_for
          ? form.trusted_x_forwarded_for
              .split(',')
              .map((item) => item.trim())
              .filter(Boolean)
          : null,
      )
      assign('encryption', form.encryption)
      assign('encryption_settings', parseJson('encryption_settings', form.encryption_settings))
      assign('disable_sni', form.disable_sni)
      assign('udp_relay_mode', form.udp_relay_mode)
      assign('zero_rtt_handshake', form.zero_rtt_handshake)
      assign('congestion_control', form.congestion_control)
      assign('cipher', form.cipher)
      assign('up_mbps', form.up_mbps ?? 0)
      assign('down_mbps', form.down_mbps ?? 0)
      assign('obfs', form.obfs)
      assign('obfs_password', form.obfs_password)
      assign('padding_scheme', form.padding_scheme)
      break
  }

  return payload
}

export const JSON_FIELDS: Record<ServerProtocol, Array<{ key: keyof NodeFormState; label: string }>> = {
  shadowsocks: [{ key: 'obfs_settings', label: 'obfs_settings' }],
  vmess: [
    { key: 'networkSettings', label: 'networkSettings' },
    { key: 'tlsSettings', label: 'tlsSettings' },
    { key: 'ruleSettings', label: 'ruleSettings' },
    { key: 'dnsSettings', label: 'dnsSettings' },
  ],
  trojan: [{ key: 'network_settings', label: 'network_settings' }],
  tuic: [],
  hysteria: [],
  vless: [
    { key: 'tls_settings', label: 'tls_settings' },
    { key: 'network_settings', label: 'network_settings' },
    { key: 'encryption_settings', label: 'encryption_settings' },
  ],
  anytls: [],
  v2node: [
    { key: 'tls_settings', label: 'tls_settings' },
    { key: 'network_settings', label: 'network_settings' },
    { key: 'encryption_settings', label: 'encryption_settings' },
  ],
}
import type { Order } from '@/types/api'

type Tone = 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'info' | 'muted'

export const ORDER_STATUS: Record<number, { label: string; tone: Tone }> = {
  0: { label: '待支付', tone: 'warning' },
  1: { label: '开通中', tone: 'info' },
  2: { label: '已取消', tone: 'muted' },
  3: { label: '已完成', tone: 'success' },
  4: { label: '已折抵', tone: 'secondary' },
}

export const COMMISSION_STATUS: Record<number, { label: string; tone: Tone }> = {
  0: { label: '待确认', tone: 'warning' },
  1: { label: '发放中', tone: 'info' },
  2: { label: '已发放', tone: 'success' },
  3: { label: '已驳回', tone: 'muted' },
}

export const ORDER_TYPE: Record<number, string> = {
  1: '新购',
  2: '续费',
  3: '变更',
  4: '流量包',
  9: '充值',
}

export const PERIOD_LABELS: Record<string, string> = {
  month_price: '月付',
  quarter_price: '季付',
  half_year_price: '半年付',
  year_price: '年付',
  two_year_price: '两年付',
  three_year_price: '三年付',
  onetime_price: '一次性',
  reset_price: '流量重置包',
}

export const PERIOD_OPTIONS = Object.entries(PERIOD_LABELS).map(([value, label]) => ({
  value,
  label,
}))

export const PLAN_PRICE_FIELDS = [
  { key: 'month_price', label: '月付' },
  { key: 'quarter_price', label: '季付' },
  { key: 'half_year_price', label: '半年付' },
  { key: 'year_price', label: '年付' },
  { key: 'two_year_price', label: '两年付' },
  { key: 'three_year_price', label: '三年付' },
  { key: 'onetime_price', label: '一次性' },
  { key: 'reset_price', label: '流量重置包' },
] as const

export const PROTOCOL_LABELS: Record<string, string> = {
  shadowsocks: 'Shadowsocks',
  vmess: 'VMess',
  v2ray: 'VMess',
  trojan: 'Trojan',
  tuic: 'TUIC',
  hysteria: 'Hysteria',
  vless: 'VLESS',
  anytls: 'AnyTLS',
  v2node: 'V2Node',
}

export const PROTOCOL_OPTIONS = [
  { value: 'trojan', label: 'Trojan' },
  { value: 'vmess', label: 'VMess' },
  { value: 'shadowsocks', label: 'Shadowsocks' },
  { value: 'tuic', label: 'TUIC' },
  { value: 'hysteria', label: 'Hysteria' },
  { value: 'vless', label: 'VLESS' },
  { value: 'anytls', label: 'AnyTLS' },
  { value: 'v2node', label: 'V2Node' },
] as const

export function protocolLabel(type: string | null | undefined): string {
  return PROTOCOL_LABELS[String(type)] || String(type || '未知')
}

export function orderStatus(status: number) {
  return ORDER_STATUS[Number(status)] || { label: `状态 ${status}`, tone: 'muted' as Tone }
}

export function commissionStatus(status: number) {
  return COMMISSION_STATUS[Number(status)] || { label: `状态 ${status}`, tone: 'muted' as Tone }
}

/** 订单已支付且存在佣金（原版后台对佣金列的展示口径） */
export function hasOrderCommission(order: Order): boolean {
  return ![0, 2].includes(Number(order.status)) && Number(order.commission_balance) > 0
}

/** 原版节点列表协议标签颜色（getTypeTag） */
export const PROTOCOL_TAG_COLORS: Record<string, string> = {
  shadowsocks: '#489851',
  vmess: '#CB3180',
  trojan: '#EAB854',
  hysteria: '#1A1A1A',
  tuic: '#9400D3',
  vless: '#4080FF',
  anytls: '#FF8C00',
  v2node: '#FF0000',
}

export function protocolTagColor(type: string | null | undefined): string {
  const normalized = type === 'v2ray' ? 'vmess' : String(type || '')
  return PROTOCOL_TAG_COLORS[normalized] || 'default'
}

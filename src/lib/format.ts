import dayjs from 'dayjs'

const GB = 1024 ** 3
const MB = 1024 ** 2

let currencySymbol = '¥'

/** 站点配置加载后写入货币符号，统一全站金额展示 */
export function setCurrencySymbol(symbol: string | null | undefined): void {
  const next = String(symbol ?? '').trim()
  if (next) currencySymbol = next
}

export function getCurrencySymbol(): string {
  return currencySymbol
}

export function formatBytes(bytes: number | string | null | undefined, digits = 1): string {
  const value = Number(bytes || 0)
  if (!Number.isFinite(value) || value <= 0) return '0 B'
  if (value >= GB) return `${(value / GB).toFixed(digits)} GB`
  if (value >= MB) return `${(value / MB).toFixed(digits)} MB`
  if (value >= 1024) return `${(value / 1024).toFixed(digits)} KB`
  return `${value.toFixed(0)} B`
}

export function formatGb(bytes: number | string | null | undefined, digits = 1): number {
  return Number(((Number(bytes || 0) / GB)).toFixed(digits))
}

export function gbToBytes(gb: number | string | null | undefined): number {
  return Math.round(Number(gb || 0) * GB)
}

/** 金额以“分”为单位 */
export function formatMoney(cents: number | string | null | undefined, withSymbol = true): string {
  const value = Number(cents || 0) / 100
  const text = value.toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return withSymbol ? `${getCurrencySymbol()}${text}` : text
}

/** 图表轴与大数字的紧凑显示，中文场景优先使用“万/亿” */
export function formatCompactNumber(value: number | string | null | undefined): string {
  const number = Number(value || 0)
  const abs = Math.abs(number)
  if (abs >= 100000000) return `${(number / 100000000).toFixed(abs >= 1000000000 ? 0 : 1)}亿`
  if (abs >= 10000) return `${(number / 10000).toFixed(abs >= 100000 ? 0 : 1)}万`
  return number.toLocaleString('zh-CN')
}

export function formatCompactMoney(
  value: number | string | null | undefined,
  symbol = getCurrencySymbol(),
): string {
  return `${symbol}${formatCompactNumber(value)}`
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(digits)}%`
}

function toMillis(value: number | string): number {
  if (typeof value === 'number') return value * 1000
  if (/^\d+$/.test(value)) return Number(value) * 1000
  return new Date(value).getTime()
}

export function formatDate(value: number | string | null | undefined, withTime = true): string {
  if (!value) return '—'
  const parsed = dayjs(toMillis(value))
  if (!parsed.isValid()) return '—'
  return parsed.format(withTime ? 'YYYY-MM-DD HH:mm' : 'YYYY-MM-DD')
}

/** 完整日期时间（精确到秒），用于账户到期与注册时间等需要精确展示的字段 */
export function formatDateTime(value: number | string | null | undefined): string {
  if (!value) return '—'
  const parsed = dayjs(toMillis(value))
  if (!parsed.isValid()) return '—'
  return parsed.format('YYYY-MM-DD HH:mm:ss')
}

/** 毫秒时间戳格式化为 HH:mm:ss，用于轮询“上次更新”提示 */
export function formatClock(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString('zh-CN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function percentChange(current: number, previous: number): number | null {
  if (!previous) return current > 0 ? 100 : null
  return ((current - previous) / previous) * 100
}
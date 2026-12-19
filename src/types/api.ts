/** 后端原始响应：成功为 { data }，列表额外带 total */
export interface ApiEnvelope<T> {
  data: T
  total?: number
  log?: unknown
}

export interface ApiErrorBody {
  message?: string
  errors?: Record<string, string[]>
}

export interface FilterRule {
  key: string
  condition: string
  value: string | number
}

export interface PaginationParams {
  current: number
  pageSize: number
  sort?: string
  sort_type?: 'ASC' | 'DESC'
  filter?: FilterRule[]
  [key: string]: unknown
}

export interface AuthData {
  token: string
  is_admin: number
  auth_data: string
}

export interface LoginPayload {
  email: string
  password: string
}

export interface CheckLoginData {
  is_login: boolean
  is_admin?: boolean
}

export interface UserInfo {
  email: string
  transfer_enable: number
  device_limit: number | null
  last_login_at: number | null
  created_at: number
  banned: number
  auto_renewal: number
  remind_expire: number
  remind_traffic: number
  expired_at: number | null
  balance: number
  commission_balance: number
  plan_id: number | null
  discount: number | null
  commission_rate: number | null
  telegram_id: number | null
  uuid: string
  avatar_url: string
}

export interface User {
  id: number
  invite_user_id: number | null
  telegram_id: number | null
  email: string
  password?: string
  password_algo?: string | null
  password_salt?: string | null
  balance: number
  discount: number | null
  commission_type: number
  commission_rate: number | null
  commission_balance: number
  t: number
  u: number
  d: number
  transfer_enable: number
  device_limit: number | null
  banned: number
  is_admin: number
  is_staff: number
  last_login_at: number | null
  last_login_ip: string | null
  uuid: string
  group_id: number | null
  plan_id: number | null
  speed_limit: number | null
  auto_renewal: number
  remind_expire: number
  remind_traffic: number
  token: string
  expired_at: number | null
  remarks: string | null
  created_at: number
  updated_at: number
  total_used?: number
  plan_name?: string
  alive_ip?: number
  ips?: string
  subscribe_url?: string
  invite_user?: User | null
}

export interface UserListResult {
  data: User[]
  total: number
}

export interface Plan {
  id: number
  group_id: number
  transfer_enable: number
  device_limit: number | null
  name: string
  speed_limit: number | null
  show: number
  sort: number | null
  renew: number
  content: string | null
  month_price: number | null
  quarter_price: number | null
  half_year_price: number | null
  year_price: number | null
  two_year_price: number | null
  three_year_price: number | null
  onetime_price: number | null
  reset_price: number | null
  reset_traffic_method: number | null
  capacity_limit: number | null
  created_at: number
  updated_at: number
  count?: number
}

export interface Order {
  id: number
  invite_user_id: number | null
  user_id: number
  plan_id: number | null
  coupon_id: number | null
  payment_id: number | null
  type: number
  period: string
  trade_no: string
  callback_no: string | null
  total_amount: number
  handling_amount: number | null
  discount_amount: number | null
  surplus_amount: number | null
  refund_amount: number | null
  balance_amount: number | null
  surplus_order_ids: number[] | null
  status: number
  commission_status: number
  commission_balance: number
  actual_commission_balance: number | null
  paid_at: number | null
  created_at: number
  updated_at: number
  plan_name?: string
  commission_log?: CommissionLog[]
  surplus_orders?: Order[]
  user_email?: string
  invite_user_email?: string
}

export interface CommissionLog {
  id: number
  invite_user_id: number
  user_id: number
  trade_no: string
  order_amount: number
  get_amount: number
  created_at: number
  updated_at: number
}

export interface ServerGroup {
  id: number
  name: string
  created_at: number
  updated_at: number
  user_count?: number
  server_count?: number
}

export interface ServerRoute {
  id: number
  remarks: string
  match: string[] | null
  action: string
  action_value: string | null
  created_at: number
  updated_at: number
}

export type ServerProtocol =
  | 'shadowsocks'
  | 'vmess'
  | 'trojan'
  | 'tuic'
  | 'hysteria'
  | 'vless'
  | 'anytls'
  | 'v2node'

export interface ServerNode {
  id: number
  name: string
  type: ServerProtocol | 'v2ray'
  host: string
  port: number | string
  server_port: number
  group_id: number[] | string[] | null
  route_id: number[] | string[] | null
  parent_id: number | null
  tags: string[] | null
  rate: string | number
  show: number
  sort: number | null
  online: number | string | null
  available_status: number
  last_check_at: number | string | null
  last_push_at: number | string | null
  created_at: number
  updated_at: number
  network?: string | null
  network_settings?: Record<string, unknown> | null
  tls?: number
  tls_settings?: Record<string, unknown> | null
  server_name?: string | null
  allow_insecure?: number
  insecure?: number
  cipher?: string | null
  obfs?: string | null
  obfs_password?: string | null
  up_mbps?: number | null
  down_mbps?: number | null
  flow?: string | null
  encryption?: string | null
  protocol?: string
  install_command?: string
  [key: string]: unknown
}

export interface DashboardOverview {
  online_user: number
  month_income: number | string
  month_register_total: number
  day_register_total: number
  ticket_pending_total: number
  commission_pending_total: number
  day_income: number | string
  last_month_income: number | string
  commission_month_payout: number | string
  commission_last_month_payout: number | string
}

export interface StatPoint {
  type: string
  date: string
  value: number
}

export interface ServerRank {
  server_id: number
  server_type: string
  u: number
  d: number
  total: number
  server_name?: string
}

export interface UserRank {
  user_id: number
  email: string
  u: number
  d: number
  total: number
  server_rate?: number
}

export interface SystemStatus {
  schedule: boolean
  horizon: boolean
  schedule_last_runtime: number | string | null
}

export interface QueueStats {
  failedJobs: number
  jobsPerMinute: number | string
  pausedMasters: number
  periods: { failedJobs: number; recentJobs: number }
  processes: number
  queueWithMaxRuntime: string | null
  queueWithMaxThroughput: string | null
  recentJobs: number
  status: boolean
  wait: Record<string, number> | unknown[]
}

export interface Payment {
  id: number
  uuid: string
  payment: string
  name: string
  icon: string | null
  config: Record<string, unknown> | string
  notify_domain: string | null
  handling_fee_fixed: number | null
  handling_fee_percent: string | number | null
  enable: number
  sort: number | null
  created_at: number
  updated_at: number
  notify_url?: string
}

export interface SystemConfig {
  ticket: Record<string, unknown>
  deposit: Record<string, unknown>
  invite: Record<string, unknown>
  site: Record<string, unknown>
  subscribe: Record<string, unknown>
  frontend: Record<string, unknown>
  server: Record<string, unknown>
  email: Record<string, unknown>
  telegram: Record<string, unknown>
  app: Record<string, unknown>
  safe: Record<string, unknown>
  [key: string]: Record<string, unknown>
}

export interface UserStatRecord {
  id: number
  user_id: number
  server_rate: string
  u: number
  d: number
  record_type: string
  record_at: number
  created_at: number
  updated_at: number
}

export interface SystemLog {
  id: number
  level: string
  message: string
  context?: string
  created_at: number
}

export interface PageQuery {
  current: number
  pageSize: number
}

export interface Coupon {
  id: number
  code: string
  name: string
  /** 1 金额（value 单位分），2 比例（value 为百分比） */
  type: number
  value: number
  show: number
  limit_use: number | null
  limit_use_with_user: number | null
  limit_plan_ids: Array<string | number> | null
  limit_period: string[] | null
  started_at: number
  ended_at: number
  created_at: number
  updated_at: number
}

export interface Giftcard {
  id: number
  code: string
  name: string
  /** 1 余额（分）、2 时长（天）、3 流量（GB）、4 重置流量、5 一次性套餐 */
  type: number
  value: number | null
  plan_id: number | null
  limit_use: number | null
  used_user_ids: number[] | string | null
  started_at: number
  ended_at: number
  created_at: number
  updated_at: number
}

export interface Notice {
  id: number
  title: string
  content: string
  show: number
  img_url: string | null
  tags: string[] | null
  created_at: number
  updated_at: number
}

export interface Ticket {
  id: number
  user_id: number
  subject: string
  level: number
  status: number
  reply_status: number
  created_at: number
  updated_at: number
}

export interface TicketMessage {
  id: number
  user_id: number
  ticket_id: number
  message: string
  created_at: number
  updated_at: number
  is_me: boolean
}

export interface TicketDetail extends Ticket {
  message: TicketMessage[]
}

export interface KnowledgeSummary {
  id: number
  title: string
  category: string | number
  show: number
  updated_at: number
}

export interface Knowledge extends KnowledgeSummary {
  language: string
  body: string
  sort: number | null
  created_at: number
}

export interface ThemeConfigField {
  label: string
  placeholder?: string
  field_name: string
  field_type: 'input' | 'select' | 'textarea'
  select_options?: Record<string, string>
  default_value?: unknown
}

export interface ThemeInfo {
  name: string
  description: string
  version?: string
  images?: string
  configs: ThemeConfigField[]
}

export interface ThemeList {
  themes: Record<string, ThemeInfo>
  active: string
}

export interface PaymentFormField {
  label?: string
  description?: string
  /** 兼容原版：input/text/string/缺省按输入框处理，alert 为提示块 */
  type?: string
  value?: string
  content?: string
  [key: string]: unknown
}

export interface QueueWorkloadItem {
  name: string
  length: number
  wait: number | string
  processes: number
  split_queues: Array<{ name: string; length: number; wait: number }> | null
}

export interface QueueMasterSupervisor {
  name?: string
  status?: string
  processes?: Array<Record<string, unknown>>
  options?: Record<string, unknown>
  [key: string]: unknown
}
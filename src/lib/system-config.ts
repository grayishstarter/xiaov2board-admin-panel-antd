import type { SystemConfig } from '@/types/api'

export type TabKey =
  | 'site'
  | 'safe'
  | 'subscribe'
  | 'deposit'
  | 'ticket'
  | 'invite'
  | 'frontend'
  | 'server'
  | 'email'
  | 'telegram'
  | 'app'

export const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'site', label: '站点' },
  { key: 'safe', label: '安全' },
  { key: 'subscribe', label: '订阅' },
  { key: 'deposit', label: '充值' },
  { key: 'ticket', label: '工单' },
  { key: 'invite', label: '邀请&佣金' },
  { key: 'frontend', label: '个性化' },
  { key: 'server', label: '节点' },
  { key: 'email', label: '邮件' },
  { key: 'telegram', label: 'Telegram' },
  { key: 'app', label: 'APP' },
]

export const FIELD_TAB: Record<string, TabKey> = {
  logo: 'site',
  force_https: 'site',
  stop_register: 'site',
  app_name: 'site',
  app_description: 'site',
  app_url: 'site',
  subscribe_url: 'site',
  subscribe_path: 'site',
  try_out_plan_id: 'site',
  try_out_hour: 'site',
  tos_url: 'site',
  currency: 'site',
  currency_symbol: 'site',
  safe_mode_enable: 'safe',
  email_verify: 'safe',
  secure_path: 'safe',
  email_whitelist_enable: 'safe',
  email_whitelist_suffix_text: 'safe',
  email_gmail_limit_enable: 'safe',
  recaptcha_enable: 'safe',
  recaptcha_key: 'safe',
  recaptcha_site_key: 'safe',
  register_limit_by_ip_enable: 'safe',
  register_limit_count: 'safe',
  register_limit_expire: 'safe',
  password_limit_enable: 'safe',
  password_limit_count: 'safe',
  password_limit_expire: 'safe',
  plan_change_enable: 'subscribe',
  reset_traffic_method: 'subscribe',
  surplus_enable: 'subscribe',
  allow_new_period: 'subscribe',
  new_order_event_id: 'subscribe',
  renew_order_event_id: 'subscribe',
  change_order_event_id: 'subscribe',
  show_info_to_server_enable: 'subscribe',
  show_subscribe_method: 'subscribe',
  show_subscribe_expire: 'subscribe',
  deposit_bounus: 'deposit',
  ticket_status: 'ticket',
  invite_force: 'invite',
  invite_commission: 'invite',
  invite_gen_limit: 'invite',
  invite_never_expire: 'invite',
  commission_first_time_enable: 'invite',
  commission_auto_check_enable: 'invite',
  commission_withdraw_limit: 'invite',
  commission_withdraw_method_text: 'invite',
  withdraw_close_enable: 'invite',
  commission_distribution_enable: 'invite',
  commission_distribution_l1: 'invite',
  commission_distribution_l2: 'invite',
  commission_distribution_l3: 'invite',
  frontend_theme: 'frontend',
  frontend_theme_sidebar: 'frontend',
  frontend_theme_header: 'frontend',
  frontend_theme_color: 'frontend',
  frontend_background_url: 'frontend',
  server_api_url: 'server',
  server_token: 'server',
  server_pull_interval: 'server',
  server_push_interval: 'server',
  server_node_report_min_traffic: 'server',
  server_device_online_min_traffic: 'server',
  device_limit_mode: 'server',
  email_template: 'email',
  email_host: 'email',
  email_port: 'email',
  email_username: 'email',
  email_password: 'email',
  email_encryption: 'email',
  email_from_address: 'email',
  telegram_bot_enable: 'telegram',
  telegram_bot_token: 'telegram',
  telegram_discuss_link: 'telegram',
  windows_version: 'app',
  windows_download_url: 'app',
  macos_version: 'app',
  macos_download_url: 'app',
  android_version: 'app',
  android_download_url: 'app',
}

const BOOLEAN_KEYS: Partial<Record<TabKey, string[]>> = {
  site: ['force_https', 'stop_register'],
  safe: [
    'safe_mode_enable',
    'email_verify',
    'email_whitelist_enable',
    'email_gmail_limit_enable',
    'recaptcha_enable',
    'register_limit_by_ip_enable',
    'password_limit_enable',
  ],
  subscribe: ['plan_change_enable', 'surplus_enable', 'allow_new_period', 'show_info_to_server_enable'],
  invite: [
    'invite_force',
    'invite_never_expire',
    'commission_first_time_enable',
    'commission_auto_check_enable',
    'withdraw_close_enable',
    'commission_distribution_enable',
  ],
  telegram: ['telegram_bot_enable'],
}

function bool(value: unknown) {
  return value ? 1 : 0
}

function int(value: unknown, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback
}

function nullableNumber(value: unknown) {
  if (value === '' || value === null || value === undefined) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function textOrNull(value: unknown) {
  const text = String(value ?? '').trim()
  return text || null
}

function listFromText(value: unknown) {
  return String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function hydrateForm(config: SystemConfig): Record<string, unknown> {
  const groups: Record<TabKey, Record<string, unknown>> = {
    site: config.site || {},
    safe: config.safe || {},
    subscribe: config.subscribe || {},
    deposit: config.deposit || {},
    ticket: config.ticket || {},
    invite: config.invite || {},
    frontend: config.frontend || {},
    server: config.server || {},
    email: config.email || {},
    telegram: config.telegram || {},
    app: config.app || {},
  }
  const result: Record<string, unknown> = {}
  for (const [tabKey, group] of Object.entries(groups) as Array<[TabKey, Record<string, unknown>]>) {
    for (const [key, value] of Object.entries(group)) {
      if (FIELD_TAB[key] === tabKey) result[key] = value
    }
  }
  for (const keys of Object.values(BOOLEAN_KEYS)) {
    for (const key of keys ?? []) result[key] = Number(result[key]) === 1
  }
  if (!Array.isArray(result.deposit_bounus)) result.deposit_bounus = []
  result.deposit_bounus = (result.deposit_bounus as unknown[]).map((item) => String(item ?? ''))
  result.commission_withdraw_method_text = Array.isArray(groups.invite.commission_withdraw_method)
    ? (groups.invite.commission_withdraw_method as unknown[]).join(', ')
    : String(result.commission_withdraw_method_text || groups.invite.commission_withdraw_method || '')
  result.email_whitelist_suffix_text = Array.isArray(groups.safe.email_whitelist_suffix)
    ? (groups.safe.email_whitelist_suffix as unknown[]).join(', ')
    : String(result.email_whitelist_suffix_text || groups.safe.email_whitelist_suffix || '')

  const numericKeys = [
    'try_out_plan_id',
    'try_out_hour',
    'reset_traffic_method',
    'new_order_event_id',
    'renew_order_event_id',
    'change_order_event_id',
    'show_subscribe_method',
    'show_subscribe_expire',
    'ticket_status',
    'server_pull_interval',
    'server_push_interval',
    'server_node_report_min_traffic',
    'server_device_online_min_traffic',
    'device_limit_mode',
    'register_limit_count',
    'register_limit_expire',
    'password_limit_count',
    'password_limit_expire',
    'invite_commission',
    'invite_gen_limit',
  ]
  for (const key of numericKeys) {
    if (result[key] !== undefined) result[key] = int(result[key])
  }
  for (const key of [
    'commission_withdraw_limit',
    'commission_distribution_l1',
    'commission_distribution_l2',
    'commission_distribution_l3',
  ]) {
    if (result[key] !== undefined) {
      const num = Number(result[key])
      result[key] = result[key] === null || result[key] === '' || !Number.isFinite(num) ? null : num
    }
  }
  return result
}

export function buildPayload(tab: TabKey, values: Record<string, any>): Record<string, unknown> {
  switch (tab) {
    case 'site':
      return {
        logo: textOrNull(values.logo),
        force_https: bool(values.force_https),
        stop_register: bool(values.stop_register),
        app_name: String(values.app_name || ''),
        app_description: String(values.app_description || ''),
        app_url: textOrNull(values.app_url),
        subscribe_url: textOrNull(values.subscribe_url),
        subscribe_path: textOrNull(values.subscribe_path),
        try_out_plan_id: int(values.try_out_plan_id),
        try_out_hour: int(values.try_out_hour, 1),
        tos_url: textOrNull(values.tos_url),
        currency: String(values.currency || 'CNY'),
        currency_symbol: String(values.currency_symbol || '¥'),
      }
    case 'safe':
      return {
        safe_mode_enable: bool(values.safe_mode_enable),
        email_verify: bool(values.email_verify),
        secure_path: String(values.secure_path || '').trim(),
        email_whitelist_enable: bool(values.email_whitelist_enable),
        email_whitelist_suffix: listFromText(values.email_whitelist_suffix_text),
        email_gmail_limit_enable: bool(values.email_gmail_limit_enable),
        recaptcha_enable: bool(values.recaptcha_enable),
        recaptcha_key: textOrNull(values.recaptcha_key),
        recaptcha_site_key: textOrNull(values.recaptcha_site_key),
        register_limit_by_ip_enable: bool(values.register_limit_by_ip_enable),
        register_limit_count: int(values.register_limit_count, 3),
        register_limit_expire: int(values.register_limit_expire, 60),
        password_limit_enable: bool(values.password_limit_enable),
        password_limit_count: int(values.password_limit_count, 5),
        password_limit_expire: int(values.password_limit_expire, 60),
      }
    case 'subscribe':
      return {
        plan_change_enable: bool(values.plan_change_enable),
        reset_traffic_method: int(values.reset_traffic_method),
        surplus_enable: bool(values.surplus_enable),
        allow_new_period: bool(values.allow_new_period),
        new_order_event_id: int(values.new_order_event_id),
        renew_order_event_id: int(values.renew_order_event_id),
        change_order_event_id: int(values.change_order_event_id),
        show_info_to_server_enable: bool(values.show_info_to_server_enable),
        show_subscribe_method: int(values.show_subscribe_method),
        show_subscribe_expire: int(values.show_subscribe_expire),
      }
    case 'deposit':
      return {
        deposit_bounus: (Array.isArray(values.deposit_bounus) ? values.deposit_bounus : [])
          .map((item: unknown) => String(item || '').trim())
          .filter(Boolean),
      }
    case 'ticket':
      return { ticket_status: int(values.ticket_status) }
    case 'invite':
      return {
        invite_force: bool(values.invite_force),
        invite_commission: int(values.invite_commission),
        invite_gen_limit: int(values.invite_gen_limit),
        invite_never_expire: bool(values.invite_never_expire),
        commission_first_time_enable: bool(values.commission_first_time_enable),
        commission_auto_check_enable: bool(values.commission_auto_check_enable),
        commission_withdraw_limit: nullableNumber(values.commission_withdraw_limit),
        commission_withdraw_method: listFromText(values.commission_withdraw_method_text),
        withdraw_close_enable: bool(values.withdraw_close_enable),
        commission_distribution_enable: bool(values.commission_distribution_enable),
        commission_distribution_l1: nullableNumber(values.commission_distribution_l1),
        commission_distribution_l2: nullableNumber(values.commission_distribution_l2),
        commission_distribution_l3: nullableNumber(values.commission_distribution_l3),
      }
    case 'frontend':
      return {
        frontend_theme: String(values.frontend_theme || ''),
        frontend_theme_sidebar: textOrNull(values.frontend_theme_sidebar),
        frontend_theme_header: textOrNull(values.frontend_theme_header),
        frontend_theme_color: textOrNull(values.frontend_theme_color),
        frontend_background_url: textOrNull(values.frontend_background_url),
      }
    case 'server':
      return {
        server_api_url: textOrNull(values.server_api_url),
        server_token: textOrNull(values.server_token),
        server_pull_interval: int(values.server_pull_interval, 60),
        server_push_interval: int(values.server_push_interval, 60),
        server_node_report_min_traffic: int(values.server_node_report_min_traffic),
        server_device_online_min_traffic: int(values.server_device_online_min_traffic),
        device_limit_mode: int(values.device_limit_mode),
      }
    case 'email':
      return {
        email_template: String(values.email_template || 'default'),
        email_host: textOrNull(values.email_host),
        email_port: textOrNull(values.email_port),
        email_username: textOrNull(values.email_username),
        email_password: values.email_password || null,
        email_encryption: textOrNull(values.email_encryption),
        email_from_address: textOrNull(values.email_from_address),
      }
    case 'telegram':
      return {
        telegram_bot_enable: bool(values.telegram_bot_enable),
        telegram_bot_token: values.telegram_bot_token || null,
        telegram_discuss_link: textOrNull(values.telegram_discuss_link),
      }
    case 'app':
      return {
        windows_version: textOrNull(values.windows_version),
        windows_download_url: textOrNull(values.windows_download_url),
        macos_version: textOrNull(values.macos_version),
        macos_download_url: textOrNull(values.macos_download_url),
        android_version: textOrNull(values.android_version),
        android_download_url: textOrNull(values.android_download_url),
      }
  }
}

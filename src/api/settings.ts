import { adminGet, adminPost } from '@/lib/http'
import type { Payment, PaymentFormField, SystemConfig } from '@/types/api'

export function fetchSystemConfig() {
  return adminGet<SystemConfig>('/config/fetch')
}

export function saveSystemConfig(payload: Record<string, unknown>) {
  return adminPost<boolean>('/config/save', payload)
}

export function fetchEmailTemplates() {
  return adminGet<string[]>('/config/getEmailTemplate')
}

export function testSendMail() {
  return adminPost<boolean>('/config/testSendMail')
}

export function setTelegramWebhook(telegramBotToken: string) {
  return adminPost<boolean>('/config/setTelegramWebhook', { telegram_bot_token: telegramBotToken })
}

export function fetchPayments() {
  return adminGet<Payment[]>('/payment/fetch')
}

export function fetchPaymentMethods() {
  return adminGet<string[]>('/payment/getPaymentMethods')
}

export function fetchPaymentForm(payload: { payment: string; id?: number }) {
  return adminPost<Record<string, PaymentFormField>>('/payment/getPaymentForm', payload)
}

export function savePayment(payload: Record<string, unknown>) {
  return adminPost<boolean>('/payment/save', payload)
}

export function dropPayment(id: number) {
  return adminPost<boolean>('/payment/drop', { id })
}

export function togglePayment(id: number) {
  return adminPost<boolean>('/payment/show', { id })
}

export function sortPayments(ids: number[]) {
  return adminPost<boolean>('/payment/sort', { ids })
}
import axios, { AxiosError, type AxiosRequestConfig } from 'axios'
import type { ApiEnvelope, ApiErrorBody } from '@/types/api'
import { adminPath, getRuntimeConfig } from './runtime'

export const TOKEN_KEY = 'authorization'

export const UNAUTHORIZED_EVENT = 'admin:unauthorized'

export class ApiError extends Error {
  status: number
  errors?: Record<string, string[]>

  constructor(status: number, message: string, errors?: Record<string, string[]>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // localStorage 不可用时忽略
  }
}

function notifyUnauthorized() {
  setToken(null)
  window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT))
}

function firstErrorMessage(data: ApiErrorBody | undefined, fallback: string): string {
  if (data?.errors) {
    const first = Object.values(data.errors).find((list) => Array.isArray(list) && list.length > 0)
    if (first?.[0]) return first[0]
  }
  return data?.message || fallback
}

const http = axios.create({
  baseURL: '/api/v1',
  timeout: 20_000,
  headers: { Accept: 'application/json' },
})

http.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.set('authorization', token)
  }
  return config
})

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const status = error.response?.status ?? 0
    let data = error.response?.data

    // blob 请求的错误体也是 Blob，需要先读成文本再解析
    if (data instanceof Blob) {
      try {
        data = JSON.parse(await data.text())
      } catch {
        data = {}
      }
    }

    const body = (data ?? {}) as ApiErrorBody
    if (status === 403) {
      notifyUnauthorized()
      throw new ApiError(403, body.message || '未登录或登录已过期')
    }

    if (status === 422) {
      throw new ApiError(422, firstErrorMessage(body, '参数校验失败'), body.errors)
    }

    if (!error.response) {
      throw new ApiError(0, '网络连接失败，请检查网络或面板地址')
    }

    throw new ApiError(status, firstErrorMessage(body, '请求失败'), body.errors)
  },
)

/** 原始 JSON 响应（不做 data 解包） */
export async function apiRequest<T>(config: AxiosRequestConfig): Promise<T> {
  const response = await http.request<T>(config)
  return response.data
}

/** GET 并解包 { data } */
export async function getData<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  const response = await http.get<ApiEnvelope<T>>(path, { params })
  return response.data.data
}

/** GET 原始响应（用于 { data, total } 列表或 Horizon 等特殊结构） */
export async function getRaw<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  const response = await http.get<T>(path, { params })
  return response.data
}

/** GET 分页列表 */
export async function getPage<T>(
  path: string,
  params?: Record<string, unknown>,
): Promise<{ data: T[]; total: number }> {
  const response = await http.get<ApiEnvelope<T[]>>(path, { params })
  return { data: response.data.data ?? [], total: Number(response.data.total ?? 0) }
}

/** POST 并解包 { data } */
export async function postData<T>(path: string, data?: unknown): Promise<T> {
  const response = await http.post<ApiEnvelope<T>>(path, data ?? {})
  return response.data.data
}

/** POST 原始响应 */
export async function postRaw<T>(path: string, data?: unknown): Promise<T> {
  const response = await http.post<T>(path, data ?? {})
  return response.data
}

/** 后台管理接口快捷方法：自动拼 /{securePath} */
export function adminGet<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  return getData<T>(adminPath(path), params)
}

export function adminGetPage<T>(path: string, params?: Record<string, unknown>) {
  return getPage<T>(adminPath(path), params)
}

export function adminPost<T>(path: string, data?: unknown): Promise<T> {
  return postData<T>(adminPath(path), data)
}

export function adminGetRaw<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  return getRaw<T>(adminPath(path), params)
}

/** 下载 CSV 等二进制内容 */
export async function downloadFile(path: string, data?: unknown, method: 'GET' | 'POST' = 'POST') {
  const response = await http.request<Blob>({
    url: path,
    method,
    data,
    responseType: 'blob',
  })
  return response.data
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return '操作失败，请稍后重试'
}

export { http }
export { getRuntimeConfig }

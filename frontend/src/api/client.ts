import { currentLocale, t } from '@/i18n'
import type { ApiFieldErrors } from '@/types'

/** 後端位置。開發時走 Vite proxy（/api），部署到不同網域時設 VITE_API_BASE_URL。 */
const configuredBase = import.meta.env.VITE_API_BASE_URL as string | undefined
const BASE_URL = configuredBase ? configuredBase.replace(/\/$/, '') : '/api' // 空字串視為未設定
const TOKEN_KEY = 'voltpulse:token'

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly fieldErrors: ApiFieldErrors = {},
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/* ------------------------------ token 儲存 ------------------------------- */

export const tokenStorage = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set(token: string): void {
    localStorage.setItem(TOKEN_KEY, token)
  },
  clear(): void {
    try {
      localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* 忽略 */
    }
  },
}

let unauthorizedHandler: (() => void) | null = null
/** 任何需要登入的請求收到 401 時呼叫（例如導回登入頁） */
export function onUnauthorized(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

/* ------------------------------ 錯誤解析 --------------------------------- */

interface ValidationItem {
  loc?: Array<string | number>
  msg?: string
}

/** 將 FastAPI 的 `detail`（字串或陣列）轉成訊息與欄位錯誤 */
export function parseErrorDetail(detail: unknown, fallback: string): { message: string; fieldErrors: ApiFieldErrors } {
  if (typeof detail === 'string') return { message: detail, fieldErrors: {} }
  if (Array.isArray(detail)) {
    const fieldErrors: ApiFieldErrors = {}
    let message = ''
    for (const item of detail as ValidationItem[]) {
      const msg = (item.msg ?? '').replace(/^Value error, /, '')
      const field = item.loc && item.loc.length > 1 ? String(item.loc[item.loc.length - 1]) : ''
      if (field && !(field in fieldErrors)) fieldErrors[field] = msg
      if (!message) message = field ? `${field}: ${msg}` : msg
    }
    return { message: message || fallback, fieldErrors }
  }
  return { message: fallback, fieldErrors: {} }
}

/* ------------------------------ 請求 ------------------------------------- */

interface RequestOptions {
  body?: unknown
  /** false 代表不帶 token，也不觸發 401 導向（登入本身） */
  auth?: boolean
}

export async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const { body, auth = true } = options
  // Accept-Language 讓後端以同一種語言回傳錯誤訊息
  const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': currentLocale() }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = auth ? tokenStorage.get() : null
  if (token) headers.Authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, t('errors.network'))
  }

  if (res.status === 204) return undefined as T

  let payload: unknown = null
  try {
    payload = await res.json()
  } catch {
    /* 非 JSON 回應 */
  }

  if (!res.ok) {
    const detail = (payload as { detail?: unknown } | null)?.detail
    const { message, fieldErrors } = parseErrorDetail(detail, t('errors.requestFailed', { status: res.status }))
    if (res.status === 401 && auth) unauthorizedHandler?.()
    throw new ApiError(res.status, message, fieldErrors)
  }
  return payload as T
}

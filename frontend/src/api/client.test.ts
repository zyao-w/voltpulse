import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, onUnauthorized, parseErrorDetail, request } from './client'

const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  onUnauthorized(null)
})

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('parseErrorDetail', () => {
  it('maps FastAPI validation items to field errors', () => {
    const r = parseErrorDetail(
      [{ loc: ['body', 'odometerKm'], msg: 'Value error, 不可小於上一筆里程 1000 km' }],
      'x',
    )
    expect(r.fieldErrors).toEqual({ odometerKm: '不可小於上一筆里程 1000 km' })
    expect(r.message).toContain('不可小於上一筆里程')
  })
  it('handles string detail and unknown shapes', () => {
    expect(parseErrorDetail('帳號或密碼錯誤', 'x').message).toBe('帳號或密碼錯誤')
    expect(parseErrorDetail(null, 'fallback').message).toBe('fallback')
  })
})

describe('request', () => {
  it('sends the Bearer token and parses JSON', async () => {
    store.set('voltpulse:token', 'abc')
    const fetchMock = vi.fn().mockResolvedValue(json(200, { ok: true }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await request('GET', '/settings')).toEqual({ ok: true })
    const init = fetchMock.mock.calls[0]![1] as RequestInit
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer abc')
  })

  it('does not send a token for login and does not trigger the 401 handler', async () => {
    store.set('voltpulse:token', 'abc')
    const handler = vi.fn()
    onUnauthorized(handler)
    const fetchMock = vi.fn().mockResolvedValue(json(401, { detail: '帳號或密碼錯誤' }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(request('POST', '/auth/login', { body: {}, auth: false })).rejects.toMatchObject({
      status: 401,
      message: '帳號或密碼錯誤',
    })
    expect((fetchMock.mock.calls[0]![1] as RequestInit).headers).not.toHaveProperty('Authorization')
    expect(handler).not.toHaveBeenCalled()
  })

  it('calls the unauthorized handler on 401 for authenticated requests', async () => {
    const handler = vi.fn()
    onUnauthorized(handler)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(401, { detail: '登入已過期' })))
    await expect(request('GET', '/records')).rejects.toBeInstanceOf(ApiError)
    expect(handler).toHaveBeenCalledOnce()
  })

  it('returns undefined for 204 and wraps network failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })))
    expect(await request('DELETE', '/records/1')).toBeUndefined()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(request('GET', '/records')).rejects.toMatchObject({ status: 0 })
  })
})

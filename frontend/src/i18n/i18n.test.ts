import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildMonthlyStats } from '@/utils/calc'
import { CHARGE_TYPES } from '@/utils/constants'
import { validateDraft } from '@/utils/validation'
import en from './en'
import { detectLocale, setLocale, t } from './index'
import zhTW from './zh-TW'

function flatten(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === 'object' && v !== null ? flatten(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`],
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  setLocale('en')
})

describe('message catalogs', () => {
  it('en and zh-TW have exactly the same keys', () => {
    expect(flatten(zhTW).sort()).toEqual(flatten(en).sort())
  })

  it('uses the same placeholders in both languages', () => {
    const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')
    const e = Object.fromEntries(flatten(en).map((k) => [k, k.split('.').reduce<any>((o, p) => o[p], en)]))
    const z = Object.fromEntries(flatten(zhTW).map((k) => [k, k.split('.').reduce<any>((o, p) => o[p], zhTW)]))
    for (const k of Object.keys(e)) {
      expect([k, placeholders(z[k])]).toEqual([k, placeholders(e[k])])
    }
  })
})

describe('locale switching', () => {
  it('translates and handles plurals', () => {
    setLocale('en')
    expect(t('dashboard.records', { count: 1 }, 1)).toBe('1 record')
    expect(t('dashboard.records', { count: 17 }, 17)).toBe('17 records')
    setLocale('zh-TW')
    expect(t('dashboard.records', { count: 17 }, 17)).toBe('共 17 筆紀錄')
  })

  it('charge type labels follow the language', () => {
    const sc = CHARGE_TYPES[0]!
    setLocale('en')
    expect([sc.label, sc.shortLabel]).toEqual(['Supercharger', 'SC'])
    setLocale('zh-TW')
    expect([sc.label, sc.shortLabel]).toEqual(['超級充電 Supercharger', '超充'])
  })

  it('validation messages follow the language', () => {
    const draft = {
      chargedAt: '2026-12-01T10:00', odometerKm: null, socBefore: 20, socAfter: 80,
      energyKwh: 10, costNtd: null, chargeType: 'public_ac' as const, location: '', note: '',
    }
    const ctx = { previousOdometerKm: 1000, nextOdometerKm: null }
    setLocale('en')
    expect(validateDraft(draft, ctx).odometerKm).toBe('Please enter the current odometer')
    setLocale('zh-TW')
    expect(validateDraft(draft, ctx).odometerKm).toBe('請輸入目前總里程')
    setLocale('en')
    expect(validateDraft({ ...draft, odometerKm: 900 }, ctx).odometerKm).toContain('1,000')
  })

  it('month labels follow the locale', () => {
    const now = new Date(2026, 11, 20)
    expect(buildMonthlyStats([], 1, now, 'zh-TW')[0]!.label).toBe('12月')
    expect(buildMonthlyStats([], 1, now, 'en')[0]!.label).toBe('Dec')
  })
})

describe('detectLocale', () => {
  const stubStorage = (value: string | null) =>
    vi.stubGlobal('localStorage', { getItem: () => value, setItem: () => undefined })

  it('prefers the saved choice', () => {
    stubStorage('zh-TW')
    vi.stubGlobal('navigator', { languages: ['en-US'], language: 'en-US' })
    expect(detectLocale()).toBe('zh-TW')
  })

  it('falls back to the browser language, then English', () => {
    stubStorage(null)
    vi.stubGlobal('navigator', { languages: ['zh-Hant-TW', 'en'], language: 'zh-Hant-TW' })
    expect(detectLocale()).toBe('zh-TW')
    vi.stubGlobal('navigator', { languages: ['fr-FR'], language: 'fr-FR' })
    expect(detectLocale()).toBe('en')
  })
})

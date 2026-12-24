import { createI18n } from 'vue-i18n'
import en from './en'
import zhTW from './zh-TW'

export type Locale = 'en' | 'zh-TW'
export const LOCALES: readonly Locale[] = ['en', 'zh-TW']

const STORAGE_KEY = 'voltpulse:locale'

const isLocale = (v: unknown): v is Locale => v === 'en' || v === 'zh-TW'

/** 先看使用者上次的選擇，其次是瀏覽器語言（中文系 → 繁體中文），其他一律英文 */
export function detectLocale(): Locale {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (isLocale(stored)) return stored
  } catch {
    /* 沒有 localStorage（例如測試環境）時略過 */
  }
  const langs = typeof navigator === 'undefined' ? [] : (navigator.languages?.length ? navigator.languages : [navigator.language])
  for (const l of langs) {
    if (l?.toLowerCase().startsWith('zh')) return 'zh-TW'
    if (l?.toLowerCase().startsWith('en')) return 'en'
  }
  return 'en'
}

export const i18n = createI18n<[typeof en], Locale, false>({
  legacy: false,
  locale: detectLocale(),
  fallbackLocale: 'en',
  messages: { en, 'zh-TW': zhTW },
})

/** 全域翻譯函式。在 template、computed 內呼叫時會跟著語言切換而更新 */
export const { t } = i18n.global

export function currentLocale(): Locale {
  return i18n.global.locale.value
}

export function setLocale(locale: Locale): void {
  i18n.global.locale.value = locale
  try {
    localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    /* 忽略 */
  }
  applyDocumentLanguage()
}

/** 同步 <html lang> 與分頁標題 */
export function applyDocumentLanguage(titleKey?: string): void {
  if (typeof document === 'undefined') return
  document.documentElement.lang = currentLocale() === 'zh-TW' ? 'zh-Hant' : 'en'
  if (titleKey) document.title = `${t(titleKey as never)} · VoltPulse`
}

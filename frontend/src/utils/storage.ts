import type { PersistedState } from '@/types'
import { DEFAULT_SETTINGS, STORAGE_KEY } from './constants'

export function emptyState(): PersistedState {
  return { version: 1, settings: { ...DEFAULT_SETTINGS }, records: [] }
}

/**
 * 讀取舊版（尚未接後端時）存在這個瀏覽器 localStorage 的資料。
 * 只用於「上傳到伺服器」的一次性搬移；沒有資料或格式不符回傳 null。
 */
export function readLegacyState(): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PersistedState>
    if (parsed.version !== 1 || !Array.isArray(parsed.records) || parsed.records.length === 0) return null
    return {
      version: 1,
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      records: parsed.records,
    }
  } catch {
    return null
  }
}

export function clearLegacyState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* 忽略 */
  }
}

import type { LocalDateTimeString } from '@/types'

const EMPTY = '—'

export function fmtNum(value: number | null | undefined, decimals = 0): string {
  if (value == null || !Number.isFinite(value)) return EMPTY
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

export function fmtMoney(value: number | null | undefined, decimals = 0): string {
  if (value == null || !Number.isFinite(value)) return EMPTY
  return `NT$${fmtNum(value, decimals)}`
}

/** `2024-12-23T10:30` → `12/23` */
export function fmtDateShort(value: LocalDateTimeString): string {
  return `${value.slice(5, 7)}/${value.slice(8, 10)}`
}

/** `2024-12-23T10:30` → `2024/12/23` */
export function fmtDate(value: LocalDateTimeString): string {
  return `${value.slice(0, 4)}/${value.slice(5, 7)}/${value.slice(8, 10)}`
}

/** `2024-12-23T10:30` → `2024/12/23 10:30` */
export function fmtDateTime(value: LocalDateTimeString): string {
  return `${value.slice(0, 4)}/${value.slice(5, 7)}/${value.slice(8, 10)} ${value.slice(11, 16)}`
}

/** 轉成 `<input type="datetime-local">` 使用的本地時間字串 */
export function toLocalInput(date: Date = new Date()): LocalDateTimeString {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}`
}

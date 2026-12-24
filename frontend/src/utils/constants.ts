import { t } from '@/i18n'
import type { ChargeType, ChargeTypeMeta, VehicleSettings } from '@/types'

export const STORAGE_KEY = 'voltpulse:v1'

/** label / shortLabel 是 getter，在 template 或 computed 內讀取時會隨語言切換更新 */
function chargeType(value: ChargeType, color: string): ChargeTypeMeta {
  return {
    value,
    color,
    get label() {
      return t(`chargeType.${value}.label`)
    },
    get shortLabel() {
      return t(`chargeType.${value}.short`)
    },
  }
}

export const CHARGE_TYPES: readonly ChargeTypeMeta[] = [
  chargeType('supercharger', '#ff4d6d'),
  chargeType('public_ac', '#00f0ff'),
  chargeType('public_dc', '#9b6dff'),
]

export const CHARGE_TYPE_MAP: Record<ChargeType, ChargeTypeMeta> = Object.fromEntries(
  CHARGE_TYPES.map((t) => [t.value, t]),
) as Record<ChargeType, ChargeTypeMeta>

export const DEFAULT_SETTINGS: VehicleSettings = {
  name: 'Model Y Performance',
  batteryCapacityKwh: 78,
  initialOdometerKm: 0,
  initialSocPercent: 100,
}


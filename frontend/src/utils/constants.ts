import type { ChargeType, ChargeTypeMeta, VehicleSettings } from '@/types'

export const STORAGE_KEY = 'voltpulse:v1'

export const CHARGE_TYPES: readonly ChargeTypeMeta[] = [
  { value: 'supercharger', label: '超級充電 Supercharger', shortLabel: '超充', color: '#ff4d6d' },
  { value: 'public_ac', label: '公共 AC', shortLabel: 'AC', color: '#00f0ff' },
  { value: 'public_dc', label: '公共 DC', shortLabel: 'DC', color: '#9b6dff' },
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


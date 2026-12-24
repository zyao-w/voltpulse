import type { ChargeType, ChargingRecord, PersistedState } from '@/types'
import { round } from './calc'
import { toLocalInput } from './format'

/** 可重現的亂數產生器，讓範例資料每次都一致 */
function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const LOCATIONS: Record<'en' | 'zh-TW', Record<ChargeType, string[]>> = {
  'zh-TW': {
    supercharger: ['台北內湖 Supercharger', '新竹竹北 Supercharger', '台中烏日 Supercharger'],
    public_ac: ['公司停車場', '社區車位', '百貨公司停車場'],
    public_dc: ['國道服務區 DC', '台南高鐵站 DC'],
  },
  en: {
    supercharger: ['Taipei Neihu Supercharger', 'Hsinchu Zhubei Supercharger', 'Taichung Wuri Supercharger'],
    public_ac: ['Office car park', 'Home parking space', 'Shopping mall car park'],
    public_dc: ['Highway service area DC', 'Tainan HSR station DC'],
  },
}
const NOTES = { 'zh-TW': '出遊途中補電', en: 'Top-up on a day trip' } as const

/** 產生最近約 5 個月的範例資料 */
export function generateDemoData(now: Date = new Date(), locale: 'en' | 'zh-TW' = 'zh-TW'): PersistedState {
  const rand = mulberry32(20241223)
  const capacity = 78
  const settings = {
    name: 'Model Y Performance',
    batteryCapacityKwh: capacity,
    initialOdometerKm: 1200,
    initialSocPercent: 92,
  }

  const count = 17
  let odo = settings.initialOdometerKm
  let soc = settings.initialSocPercent
  const records: ChargingRecord[] = []

  for (let i = 0; i < count; i++) {
    const daysAgo = Math.round((count - 1 - i) * 9.5 + 1 + rand() * 1.5)
    const date = new Date(now)
    date.setDate(date.getDate() - daysAgo)
    date.setHours(8 + Math.floor(rand() * 14), Math.floor(rand() * 60), 0, 0)

    const socBefore = Math.floor(10 + rand() * 28)
    const consumed = ((soc - socBefore) / 100) * capacity
    const efficiency = 14.6 + rand() * 5
    odo += Math.round((consumed / efficiency) * 100)

    const r = rand()
    const chargeType: ChargeType = r < 0.45 ? 'supercharger' : r < 0.78 ? 'public_ac' : 'public_dc'
    const socAfter =
      chargeType === 'public_ac'
        ? Math.floor(90 + rand() * 11)
        : Math.floor(75 + rand() * 16)
    const energyKwh = round(
      ((socAfter - socBefore) / 100) * capacity * (chargeType === 'public_ac' ? 1.1 : 1.05),
      1,
    )
    const rate =
      chargeType === 'supercharger'
        ? 9 + rand() * 1.8
        : chargeType === 'public_dc'
          ? 8 + rand() * 3
          : 5.5 + rand() * 2
    const spots = LOCATIONS[locale][chargeType]
    const stamp = date.toISOString()

    records.push({
      id: `demo-${i + 1}`,
      chargedAt: toLocalInput(date),
      odometerKm: odo,
      socBefore,
      socAfter,
      energyKwh,
      costNtd: i === 4 ? null : Math.round(energyKwh * rate),
      chargeType,
      location: spots[Math.floor(rand() * spots.length)] ?? '',
      note: i % 6 === 0 ? NOTES[locale] : '',
      createdAt: stamp,
      updatedAt: stamp,
    })
    soc = socAfter
  }

  return { version: 1, settings, records }
}

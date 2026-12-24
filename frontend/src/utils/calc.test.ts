import { describe, expect, it } from 'vitest'
import type { ChargingRecord, VehicleSettings } from '@/types'
import {
  buildAnalytics,
  buildDashboardSummary,
  buildMonthlyStats,
  buildPeriodMonthlyStats,
  filterByPeriod,
  calcDrive,
  enrichRecords,
  findNeighbors,
} from './calc'
import { validateDraft } from './validation'

const settings: VehicleSettings = {
  name: 'Model Y Performance',
  batteryCapacityKwh: 78,
  initialOdometerKm: 1000,
  initialSocPercent: 80,
}

function rec(partial: Partial<ChargingRecord> & Pick<ChargingRecord, 'id'>): ChargingRecord {
  return {
    chargedAt: '2024-12-01T10:00',
    odometerKm: 1000,
    socBefore: 20,
    socAfter: 80,
    energyKwh: 40,
    costNtd: 400,
    chargeType: 'supercharger',
    location: '',
    note: '',
    createdAt: '',
    updatedAt: '',
    ...partial,
  }
}

describe('calcDrive', () => {
  it('matches the spec example: 250 km, 80% → 25% ⇒ 42.9 kWh, 17.16 kWh/100km', () => {
    const r = calcDrive({
      previousOdometerKm: 1000,
      previousSocAfter: 80,
      odometerKm: 1250,
      socBefore: 25,
      batteryCapacityKwh: 78,
    })
    expect(r.intervalKm).toBe(250)
    expect(r.consumedKwh).toBeCloseTo(42.9, 5)
    expect(r.efficiency).toBeCloseTo(17.16, 5)
  })

  it('returns null efficiency when SOC did not drop or distance is 0', () => {
    const base = { previousOdometerKm: 1000, previousSocAfter: 50, batteryCapacityKwh: 78 }
    expect(calcDrive({ ...base, odometerKm: 1100, socBefore: 60 }).efficiency).toBeNull()
    expect(calcDrive({ ...base, odometerKm: 1000, socBefore: 30 }).efficiency).toBeNull()
  })
})

describe('enrichRecords / summaries', () => {
  const records = [
    rec({ id: 'b', chargedAt: '2024-12-10T10:00', odometerKm: 1500, socBefore: 30, socAfter: 90, energyKwh: 50, costNtd: 500 }),
    rec({ id: 'a', chargedAt: '2024-12-01T10:00', odometerKm: 1250, socBefore: 25, socAfter: 80, energyKwh: 45, costNtd: 450 }),
  ]
  const enriched = enrichRecords(records, settings)

  it('sorts by time and chains previous odometer / SOC', () => {
    expect(enriched.map((r) => r.id)).toEqual(['a', 'b'])
    expect(enriched[0]!.metrics.intervalKm).toBe(250)
    expect(enriched[0]!.metrics.efficiencyKwhPer100Km).toBeCloseTo(17.16, 2)
    expect(enriched[1]!.metrics.previousOdometerKm).toBe(1250)
    expect(enriched[1]!.metrics.previousSocAfter).toBe(80)
  })

  it('builds dashboard totals', () => {
    const s = buildDashboardSummary(enriched, settings, new Date(2024, 11, 20))
    expect(s.currentOdometerKm).toBe(1500)
    expect(s.distanceTraveledKm).toBe(500)
    expect(s.totalEnergyKwh).toBe(95)
    expect(s.totalCostNtd).toBe(950)
    expect(s.costPerKm).toBeCloseTo(1.9, 5)
    expect(s.monthDistanceKm).toBe(500)
    // (42.9 + 39) / 500 * 100
    expect(s.avgEfficiency).toBeCloseTo(16.38, 2)
  })

  it('fills empty months with zeros', () => {
    const m = buildMonthlyStats(enriched, 3, new Date(2024, 11, 20))
    expect(m.map((x) => x.month)).toEqual(['2024-10', '2024-11', '2024-12'])
    expect(m[0]!.distanceKm).toBe(0)
    expect(m[0]!.efficiency).toBeNull()
    expect(m[2]!.costNtd).toBe(950)
  })

  it('finds efficiency extremes', () => {
    const a = buildAnalytics(enriched)
    expect(a.maxEfficiency?.recordId).toBe('a')
    expect(a.minEfficiency?.recordId).toBe('b')
    expect(a.avgCostPerKwh).toBeCloseTo(10, 5)
  })
})

describe('findNeighbors', () => {
  const sorted = [
    rec({ id: '1', chargedAt: '2024-12-01T10:00' }),
    rec({ id: '2', chargedAt: '2024-12-05T10:00' }),
    rec({ id: '3', chargedAt: '2024-12-09T10:00' }),
  ]
  it('returns previous and next around a timestamp, excluding the edited record', () => {
    const n = findNeighbors(sorted, '2024-12-05T10:00', '2')
    expect(n.previous?.id).toBe('1')
    expect(n.next?.id).toBe('3')
  })
})

describe('validateDraft', () => {
  const draft = {
    chargedAt: '2024-12-10T10:00',
    odometerKm: 1100,
    socBefore: 20,
    socAfter: 80,
    energyKwh: 40,
    costNtd: null,
    chargeType: 'public_ac' as const,
    location: '',
    note: '',
  }
  const ctx = { previousOdometerKm: 1000, nextOdometerKm: null }

  it('accepts a valid draft', () => {
    expect(validateDraft(draft, ctx)).toEqual({})
  })
  it('rejects odometer below previous and SOC not increasing', () => {
    const e = validateDraft({ ...draft, odometerKm: 900, socAfter: 10 }, ctx)
    expect(e.odometerKm).toBeTruthy()
    expect(e.socAfter).toBeTruthy()
  })
  it('requires odometer, energy and charge type', () => {
    const e = validateDraft({ ...draft, odometerKm: null, energyKwh: null, chargeType: null }, ctx)
    expect(Object.keys(e).sort()).toEqual(['chargeType', 'energyKwh', 'odometerKm'])
  })
})

describe('period filtering', () => {
  const settings2: VehicleSettings = { ...settings, initialOdometerKm: 1000, initialSocPercent: 80 }
  const recs = enrichRecords(
    [
      rec({ id: 'a', chargedAt: '2025-03-01T10:00', odometerKm: 1200, socBefore: 30, socAfter: 80 }),
      rec({ id: 'b', chargedAt: '2025-11-20T10:00', odometerKm: 2000, socBefore: 30, socAfter: 80 }),
      rec({ id: 'c', chargedAt: '2026-02-10T10:00', odometerKm: 2500, socBefore: 30, socAfter: 80 }),
    ],
    settings2,
  )
  const now = new Date(2026, 3, 15)

  it('filters by calendar year', () => {
    expect(filterByPeriod(recs, 'thisYear', now).map((r) => r.id)).toEqual(['c'])
    expect(filterByPeriod(recs, 'lastYear', now).map((r) => r.id)).toEqual(['a', 'b'])
    expect(filterByPeriod(recs, 'all', now).map((r) => r.id)).toEqual(['a', 'b', 'c'])
  })

  it('period totals add up to the all-time totals', () => {
    const all = buildAnalytics(recs)
    const parts = buildAnalytics(filterByPeriod(recs, 'lastYear', now)).totalDistanceKm + buildAnalytics(filterByPeriod(recs, 'thisYear', now)).totalDistanceKm
    expect(all.totalDistanceKm).toBe(1500)
    expect(parts).toBe(all.totalDistanceKm)
  })

  it('builds the month range for each period', () => {
    const m = (p: 'thisYear' | 'lastYear' | 'all') => buildPeriodMonthlyStats(recs, p, now, 'en')
    expect(m('thisYear').map((x) => x.month)).toEqual(['2026-01', '2026-02', '2026-03', '2026-04'])
    expect(m('lastYear')).toHaveLength(12)
    expect(m('lastYear')[0]!.label).toBe('Jan')
    const all = m('all')
    expect(all[0]!.month).toBe('2025-03')
    expect(all.at(-1)!.month).toBe('2026-04')
    expect(all[0]!.label).toBe('25/03') // 跨年時帶年份
  })

  it('shows at least six months for "all" when the data is recent', () => {
    const only = enrichRecords([rec({ id: 'x', chargedAt: '2026-04-02T10:00', odometerKm: 1100 })], settings2)
    expect(buildPeriodMonthlyStats(only, 'all', now, 'en')).toHaveLength(6)
  })
})

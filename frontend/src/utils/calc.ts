import type {
  AnalyticsSummary,
  ChargeTypeStat,
  ChargingRecord,
  DashboardSummary,
  EfficiencyExtreme,
  EnrichedRecord,
  LocalDateTimeString,
  MonthKey,
  MonthlyStat,
  RecordNeighbors,
  VehicleSettings,
} from '@/types'
import { CHARGE_TYPES } from './constants'

export function round(value: number, decimals = 1): number {
  const f = 10 ** decimals
  return Math.round(value * f) / f
}

const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0)

export function monthKeyOf(chargedAt: LocalDateTimeString): MonthKey {
  return chargedAt.slice(0, 7)
}

export function monthKeyOfDate(date: Date): MonthKey {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** 依時間排序（舊 → 新）；時間相同時以里程排序 */
export function sortRecords<T extends Pick<ChargingRecord, 'chargedAt' | 'odometerKm'>>(
  list: readonly T[],
): T[] {
  return [...list].sort((a, b) => {
    if (a.chargedAt === b.chargedAt) return a.odometerKm - b.odometerKm
    return a.chargedAt < b.chargedAt ? -1 : 1
  })
}

/**
 * 計算兩次充電之間的行駛與耗電。
 *
 * 耗電 = (上次充電後 SOC − 本次充電前 SOC) / 100 × 電池容量
 * 能耗 = 耗電 / 區間里程 × 100
 */
export function calcDrive(args: {
  previousOdometerKm: number
  previousSocAfter: number
  odometerKm: number
  socBefore: number
  batteryCapacityKwh: number
}): { intervalKm: number; consumedKwh: number | null; efficiency: number | null } {
  const intervalKm = Math.max(0, round(args.odometerKm - args.previousOdometerKm, 1))
  const socDrop = args.previousSocAfter - args.socBefore
  const consumedKwh = socDrop > 0 ? (socDrop / 100) * args.batteryCapacityKwh : null
  const efficiency =
    consumedKwh != null && intervalKm > 0 ? (consumedKwh / intervalKm) * 100 : null
  return { intervalKm, consumedKwh, efficiency }
}

/** 找出指定時間點前後相鄰的紀錄。`sorted` 必須已依時間排序。 */
export function findNeighbors(
  sorted: readonly ChargingRecord[],
  chargedAt: LocalDateTimeString,
  excludeId?: string,
): RecordNeighbors {
  let previous: ChargingRecord | null = null
  let next: ChargingRecord | null = null
  for (const r of sorted) {
    if (r.id === excludeId) continue
    if (r.chargedAt <= chargedAt) previous = r
    else {
      next = r
      break
    }
  }
  return { previous, next }
}

/** 為每筆紀錄加上與前一筆比較的衍生數值（回傳舊 → 新） */
export function enrichRecords(
  records: readonly ChargingRecord[],
  settings: VehicleSettings,
): EnrichedRecord[] {
  let prevOdo = settings.initialOdometerKm
  let prevSoc = settings.initialSocPercent
  return sortRecords(records).map((r) => {
    const drive = calcDrive({
      previousOdometerKm: prevOdo,
      previousSocAfter: prevSoc,
      odometerKm: r.odometerKm,
      socBefore: r.socBefore,
      batteryCapacityKwh: settings.batteryCapacityKwh,
    })
    const enriched: EnrichedRecord = {
      ...r,
      metrics: {
        previousOdometerKm: prevOdo,
        previousSocAfter: prevSoc,
        intervalKm: drive.intervalKm,
        consumedKwh: drive.consumedKwh,
        efficiencyKwhPer100Km: drive.efficiency,
        costPerKwh: r.costNtd != null && r.energyKwh > 0 ? r.costNtd / r.energyKwh : null,
        socGained: r.socAfter - r.socBefore,
      },
    }
    prevOdo = r.odometerKm
    prevSoc = r.socAfter
    return enriched
  })
}

/** 以里程加權的平均能耗（只計入能算出能耗的區間） */
export function weightedEfficiency(records: readonly EnrichedRecord[]): number | null {
  const valid = records.filter((r) => r.metrics.efficiencyKwhPer100Km != null)
  const km = sum(valid.map((r) => r.metrics.intervalKm))
  if (km <= 0) return null
  return (sum(valid.map((r) => r.metrics.consumedKwh ?? 0)) / km) * 100
}

export function buildDashboardSummary(
  enriched: readonly EnrichedRecord[],
  settings: VehicleSettings,
  now: Date = new Date(),
): DashboardSummary {
  const latest = enriched.at(-1) ?? null
  const currentOdometerKm = latest?.odometerKm ?? settings.initialOdometerKm
  const distanceTraveledKm = Math.max(0, currentOdometerKm - settings.initialOdometerKm)
  const totalCostNtd = sum(enriched.map((r) => r.costNtd ?? 0))
  const thisMonth = monthKeyOfDate(now)
  const monthRecords = enriched.filter((r) => monthKeyOf(r.chargedAt) === thisMonth)

  return {
    vehicleName: settings.name,
    currentOdometerKm,
    distanceTraveledKm,
    totalEnergyKwh: sum(enriched.map((r) => r.energyKwh)),
    totalCostNtd,
    avgEfficiency: weightedEfficiency(enriched),
    costPerKm: distanceTraveledKm > 0 ? totalCostNtd / distanceTraveledKm : null,
    monthDistanceKm: sum(monthRecords.map((r) => r.metrics.intervalKm)),
    monthCostNtd: sum(monthRecords.map((r) => r.costNtd ?? 0)),
    recordCount: enriched.length,
    latestSocPercent: latest?.socAfter ?? settings.initialSocPercent,
    latestChargedAt: latest?.chargedAt ?? null,
  }
}

/** 最近 `count` 個月（含本月）的逐月統計，沒有資料的月份補 0 */
export function buildMonthlyStats(
  enriched: readonly EnrichedRecord[],
  count: number,
  now: Date = new Date(),
): MonthlyStat[] {
  const result: MonthlyStat[] = []
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const month = monthKeyOfDate(d)
    const recs = enriched.filter((r) => monthKeyOf(r.chargedAt) === month)
    result.push({
      month,
      label: `${d.getMonth() + 1}月`,
      distanceKm: sum(recs.map((r) => r.metrics.intervalKm)),
      energyKwh: sum(recs.map((r) => r.energyKwh)),
      costNtd: sum(recs.map((r) => r.costNtd ?? 0)),
      efficiency: weightedEfficiency(recs),
      chargeCount: recs.length,
    })
  }
  return result
}

export function buildAnalytics(
  enriched: readonly EnrichedRecord[],
  settings: VehicleSettings,
): AnalyticsSummary {
  const latestOdo = enriched.at(-1)?.odometerKm ?? settings.initialOdometerKm
  const totalDistanceKm = Math.max(0, latestOdo - settings.initialOdometerKm)
  const withCost = enriched.filter((r) => r.costNtd != null)
  const costSum = sum(withCost.map((r) => r.costNtd ?? 0))
  const costEnergy = sum(withCost.map((r) => r.energyKwh))

  const withEff = enriched.filter((r) => r.metrics.efficiencyKwhPer100Km != null)
  const toExtreme = (r: EnrichedRecord): EfficiencyExtreme => ({
    value: r.metrics.efficiencyKwhPer100Km ?? 0,
    recordId: r.id,
    chargedAt: r.chargedAt,
  })
  let max: EnrichedRecord | null = null
  let min: EnrichedRecord | null = null
  for (const r of withEff) {
    const v = r.metrics.efficiencyKwhPer100Km ?? 0
    if (!max || v > (max.metrics.efficiencyKwhPer100Km ?? 0)) max = r
    if (!min || v < (min.metrics.efficiencyKwhPer100Km ?? 0)) min = r
  }

  return {
    totalDistanceKm,
    totalEnergyKwh: sum(enriched.map((r) => r.energyKwh)),
    avgCostPerKwh: costEnergy > 0 ? costSum / costEnergy : null,
    costPerKm: totalDistanceKm > 0 ? sum(enriched.map((r) => r.costNtd ?? 0)) / totalDistanceKm : null,
    maxEfficiency: max ? toExtreme(max) : null,
    minEfficiency: min ? toExtreme(min) : null,
  }
}

export function buildChargeTypeStats(enriched: readonly EnrichedRecord[]): ChargeTypeStat[] {
  const totalEnergy = sum(enriched.map((r) => r.energyKwh))
  return CHARGE_TYPES.map((t) => {
    const recs = enriched.filter((r) => r.chargeType === t.value)
    const withCost = recs.filter((r) => r.costNtd != null)
    const costSum = sum(withCost.map((r) => r.costNtd ?? 0))
    const costEnergy = sum(withCost.map((r) => r.energyKwh))
    const energyKwh = sum(recs.map((r) => r.energyKwh))
    return {
      type: t.value,
      label: t.shortLabel,
      color: t.color,
      count: recs.length,
      energyKwh,
      costNtd: costSum,
      avgCostPerKwh: costEnergy > 0 ? costSum / costEnergy : null,
      energyShare: totalEnergy > 0 ? energyKwh / totalEnergy : 0,
    }
  })
}

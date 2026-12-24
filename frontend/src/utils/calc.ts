import type {
  AnalyticsPeriod,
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

function monthStat(
  enriched: readonly EnrichedRecord[],
  d: Date,
  locale: string,
  withYear: boolean,
): MonthlyStat {
  const month = monthKeyOfDate(d)
  const recs = enriched.filter((r) => monthKeyOf(r.chargedAt) === month)
  return {
    month,
    // 同一年內只顯示月份（zh-TW「12月」、en「Dec」）；跨年時改成「26/12」避免混淆
    label: withYear
      ? `${String(d.getFullYear()).slice(2)}/${String(d.getMonth() + 1).padStart(2, '0')}`
      : new Intl.DateTimeFormat(locale, { month: 'short' }).format(d),
    distanceKm: sum(recs.map((r) => r.metrics.intervalKm)),
    energyKwh: sum(recs.map((r) => r.energyKwh)),
    costNtd: sum(recs.map((r) => r.costNtd ?? 0)),
    efficiency: weightedEfficiency(recs),
    chargeCount: recs.length,
  }
}

/** 最近 `count` 個月（含本月）的逐月統計，沒有資料的月份補 0 */
export function buildMonthlyStats(
  enriched: readonly EnrichedRecord[],
  count: number,
  now: Date = new Date(),
  locale = 'zh-TW',
): MonthlyStat[] {
  const result: MonthlyStat[] = []
  for (let i = count - 1; i >= 0; i--) {
    result.push(monthStat(enriched, new Date(now.getFullYear(), now.getMonth() - i, 1), locale, false))
  }
  return result
}

/** 依期間篩選紀錄：今年、去年（以充電日期的年份為準）或全部 */
export function filterByPeriod(
  enriched: readonly EnrichedRecord[],
  period: AnalyticsPeriod,
  now: Date = new Date(),
): EnrichedRecord[] {
  if (period === 'all') return [...enriched]
  const year = now.getFullYear() - (period === 'lastYear' ? 1 : 0)
  return enriched.filter((r) => r.chargedAt.startsWith(`${year}-`))
}

/**
 * 圖表用的逐月統計。
 * - 今年：1 月到本月
 * - 去年：1–12 月
 * - 全部：從第一筆紀錄的月份到本月（至少 6 個月，跨年時標籤帶年份）
 */
export function buildPeriodMonthlyStats(
  all: readonly EnrichedRecord[],
  period: AnalyticsPeriod,
  now: Date = new Date(),
  locale = 'zh-TW',
): MonthlyStat[] {
  let start: Date
  let end: Date
  if (period === 'thisYear') {
    start = new Date(now.getFullYear(), 0, 1)
    end = new Date(now.getFullYear(), now.getMonth(), 1)
  } else if (period === 'lastYear') {
    start = new Date(now.getFullYear() - 1, 0, 1)
    end = new Date(now.getFullYear() - 1, 11, 1)
  } else {
    const first = all[0]
    const firstYear = first ? Number(first.chargedAt.slice(0, 4)) : now.getFullYear()
    const firstMonth = first ? Number(first.chargedAt.slice(5, 7)) - 1 : now.getMonth()
    end = new Date(now.getFullYear(), now.getMonth(), 1)
    start = new Date(firstYear, firstMonth, 1)
    const minStart = new Date(end.getFullYear(), end.getMonth() - 5, 1)
    if (start > minStart) start = minStart
  }
  const withYear = period === 'all' && start.getFullYear() !== end.getFullYear()
  const result: MonthlyStat[] = []
  for (let d = new Date(start); d <= end; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    result.push(monthStat(all, d, locale, withYear))
  }
  return result
}

/** 傳入的紀錄（通常已依期間篩選）的統計。里程以各區間里程加總，與逐月統計一致。 */
export function buildAnalytics(enriched: readonly EnrichedRecord[]): AnalyticsSummary {
  const totalDistanceKm = sum(enriched.map((r) => r.metrics.intervalKm))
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

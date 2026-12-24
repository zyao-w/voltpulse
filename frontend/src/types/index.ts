/**
 * VoltPulse 全域型別定義。
 * 所有 domain model、計算結果、表單、圖表與持久化資料的型別都集中在這裡。
 */

/* -------------------------------------------------------------------------- */
/* 基本別名                                                                    */
/* -------------------------------------------------------------------------- */

/** 本地時間字串，格式 `YYYY-MM-DDTHH:mm`（與 <input type="datetime-local"> 相同，可直接字串排序） */
export type LocalDateTimeString = string

/** 月份鍵值，格式 `YYYY-MM` */
export type MonthKey = string

/** ISO 8601 時間戳（`new Date().toISOString()`） */
export type IsoTimestamp = string

/** 強調色名稱，對應 CSS 變數 `--cyan` 等 */
export type AccentColor = 'cyan' | 'emerald' | 'violet' | 'amber' | 'coral'

/* -------------------------------------------------------------------------- */
/* Domain：車輛與充電紀錄                                                      */
/* -------------------------------------------------------------------------- */

/** 充電類型 */
export type ChargeType = 'supercharger' | 'public_ac' | 'public_dc'

/** 充電類型的顯示資訊 */
export interface ChargeTypeMeta {
  value: ChargeType
  /** 完整名稱，用於下拉選單 */
  label: string
  /** 簡稱，用於圖表與標籤 */
  shortLabel: string
  /** 圖表與標籤的霓虹色（hex） */
  color: string
}

/** 車輛設定。所有「推估」數值都依賴這份資料。 */
export interface VehicleSettings {
  /** 車輛名稱，例如 Model Y Performance */
  name: string
  /** 電池可用容量（kWh），用於以 SOC 差推估耗電量 */
  batteryCapacityKwh: number
  /** 開始記錄時的里程（km） */
  initialOdometerKm: number
  /** 開始記錄時的 SOC（%），用於計算第一筆紀錄的耗電 */
  initialSocPercent: number
}

/** 使用者實際輸入並儲存的充電紀錄欄位（不含系統欄位） */
export interface ChargingRecordInput {
  chargedAt: LocalDateTimeString
  /** 目前總里程（km） */
  odometerKm: number
  /** 充電前 SOC（%） */
  socBefore: number
  /** 充電後 SOC（%） */
  socAfter: number
  /** 充電輸入電量（kWh） */
  energyKwh: number
  /** 充電費用（NT$），未填為 null */
  costNtd: number | null
  chargeType: ChargeType
  /** 充電地點，未填為空字串 */
  location: string
  /** 備註，未填為空字串 */
  note: string
}

/** 已儲存的充電紀錄 */
export interface ChargingRecord extends ChargingRecordInput {
  id: string
  createdAt: IsoTimestamp
  updatedAt: IsoTimestamp
}

/** 與上一筆紀錄比較後得到的衍生數值 */
export interface RecordMetrics {
  /** 上一筆（或初始設定）的里程 */
  previousOdometerKm: number
  /** 上一筆（或初始設定）的充電後 SOC */
  previousSocAfter: number
  /** 區間行駛里程（km） */
  intervalKm: number
  /** 區間內以 SOC 差推估的耗電量（kWh）；SOC 沒有下降時為 null */
  consumedKwh: number | null
  /** 能耗（kWh/100km）；缺少耗電或里程為 0 時為 null */
  efficiencyKwhPer100Km: number | null
  /** 單價（NT$/kWh）；未填費用時為 null */
  costPerKwh: number | null
  /** 本次充電 SOC 增加量（百分點） */
  socGained: number
}

/** 紀錄加上衍生數值，供列表與統計使用 */
export interface EnrichedRecord extends ChargingRecord {
  metrics: RecordMetrics
}

/* -------------------------------------------------------------------------- */
/* 表單                                                                        */
/* -------------------------------------------------------------------------- */

/** 表單草稿：數字欄位可為 null（使用者尚未輸入） */
export interface ChargingRecordDraft {
  chargedAt: LocalDateTimeString
  odometerKm: number | null
  socBefore: number
  socAfter: number
  energyKwh: number | null
  costNtd: number | null
  chargeType: ChargeType | null
  location: string
  note: string
}

/** 表單欄位錯誤訊息 */
export type RecordFormErrors = Partial<Record<keyof ChargingRecordDraft, string>>

/** 驗證時需要的上下文：相鄰紀錄的里程 */
export interface ValidationContext {
  previousOdometerKm: number
  /** 下一筆紀錄的里程；沒有下一筆時為 null */
  nextOdometerKm: number | null
}

/** 表單下方「系統自動計算預覽」 */
export interface RecordPreview {
  intervalKm: number | null
  consumedKwh: number | null
  efficiencyKwhPer100Km: number | null
  costPerKwh: number | null
  /** 以 SOC 差推估電池實際增加的電量（kWh） */
  estimatedChargedKwh: number | null
}

/** 前後相鄰的紀錄 */
export interface RecordNeighbors {
  previous: ChargingRecord | null
  next: ChargingRecord | null
}

/* -------------------------------------------------------------------------- */
/* 統計                                                                        */
/* -------------------------------------------------------------------------- */

/** Dashboard 摘要 */
export interface DashboardSummary {
  vehicleName: string
  /** 目前總里程（最新一筆 Odometer） */
  currentOdometerKm: number
  /** 累積行駛距離（目前總里程 − 初始里程） */
  distanceTraveledKm: number
  totalEnergyKwh: number
  totalCostNtd: number
  /** 平均能耗 kWh/100km（以里程加權） */
  avgEfficiency: number | null
  /** 平均每公里成本 NT$/km */
  costPerKm: number | null
  monthDistanceKm: number
  monthCostNtd: number
  recordCount: number
  /** 最近一次充電後 SOC；沒有紀錄時為初始 SOC */
  latestSocPercent: number
  latestChargedAt: LocalDateTimeString | null
}

/** Analytics 的期間篩選 */
export type AnalyticsPeriod = 'thisYear' | 'lastYear' | 'all'

/** 單月統計 */
export interface MonthlyStat {
  month: MonthKey
  /** 圖表標籤，例如「12月」 */
  label: string
  distanceKm: number
  energyKwh: number
  costNtd: number
  /** 該月能耗 kWh/100km；沒有可計算的區間為 null */
  efficiency: number | null
  chargeCount: number
}

/** 單次能耗極值 */
export interface EfficiencyExtreme {
  value: number
  recordId: string
  chargedAt: LocalDateTimeString
}

/** Analytics 摘要 */
export interface AnalyticsSummary {
  totalDistanceKm: number
  totalEnergyKwh: number
  /** 平均電價 NT$/kWh（只計入有填費用的紀錄） */
  avgCostPerKwh: number | null
  costPerKm: number | null
  maxEfficiency: EfficiencyExtreme | null
  minEfficiency: EfficiencyExtreme | null
}

/** 各充電類型的統計 */
export interface ChargeTypeStat {
  type: ChargeType
  label: string
  color: string
  count: number
  energyKwh: number
  costNtd: number
  /** 該類型平均電價 NT$/kWh；沒有費用資料為 null */
  avgCostPerKwh: number | null
  /** 佔總充電量的比例 0–1 */
  energyShare: number
}

/* -------------------------------------------------------------------------- */
/* 歷史列表                                                                    */
/* -------------------------------------------------------------------------- */

export type SortOrder = 'asc' | 'desc'

export interface HistoryQuery {
  sort: SortOrder
  type: ChargeType | 'all'
}

/* -------------------------------------------------------------------------- */
/* 圖表                                                                        */
/* -------------------------------------------------------------------------- */

export interface LineSeries {
  name: string
  color: string
  /** 與 labels 等長；null 代表該點沒有資料 */
  values: Array<number | null>
}

export interface BarDatum {
  label: string
  value: number
  /** 未指定時使用圖表預設色 */
  color?: string
}

export interface DonutSlice {
  label: string
  value: number
  color: string
}

export interface ChartScale {
  min: number
  max: number
  step: number
}

/* -------------------------------------------------------------------------- */
/* 持久化                                                                      */
/* -------------------------------------------------------------------------- */

/** 寫入 localStorage 的資料結構 */
export interface PersistedState {
  version: 1
  settings: VehicleSettings
  records: ChargingRecord[]
}

/* -------------------------------------------------------------------------- */
/* 後端 API                                                                    */
/* -------------------------------------------------------------------------- */

/** POST /api/auth/login 的請求 */
export interface LoginRequest {
  username: string
  password: string
}

/** POST /api/auth/login 的回應（欄位名稱為後端的 snake_case） */
export interface TokenResponse {
  access_token: string
  token_type: 'bearer'
  /** 有效秒數 */
  expires_in: number
}

/** 欄位名稱 → 錯誤訊息，由後端 422 回應轉換而來 */
export type ApiFieldErrors = Record<string, string>

/** PUT /api/data/import 的回應 */
export interface ImportResult {
  records: number
}

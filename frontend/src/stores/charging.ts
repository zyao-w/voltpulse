import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ApiError, dataApi, recordsApi, settingsApi } from '@/api'
import type {
  ChargingRecord,
  ChargingRecordInput,
  EnrichedRecord,
  PersistedState,
  VehicleSettings,
} from '@/types'
import {
  buildAnalytics,
  buildChargeTypeStats,
  buildDashboardSummary,
  buildMonthlyStats,
  enrichRecords,
  sortRecords,
} from '@/utils/calc'
import { DEFAULT_SETTINGS } from '@/utils/constants'
import { generateDemoData } from '@/utils/demo'

/** 資料來源是後端 API；這個 store 只在記憶體中保存最近一次從伺服器取得的內容。 */
export const useChargingStore = defineStore('charging', () => {
  const settings = ref<VehicleSettings>({ ...DEFAULT_SETTINGS })
  const records = ref<ChargingRecord[]>([])
  const loaded = ref(false)
  const loading = ref(false)
  const loadError = ref('')

  /** 依時間排序（舊 → 新）的原始紀錄 */
  const sortedRecords = computed(() => sortRecords(records.value))
  /** 含衍生數值（舊 → 新） */
  const enriched = computed<EnrichedRecord[]>(() => enrichRecords(records.value, settings.value))
  const summary = computed(() => buildDashboardSummary(enriched.value, settings.value))
  const monthly6 = computed(() => buildMonthlyStats(enriched.value, 6))
  const monthly12 = computed(() => buildMonthlyStats(enriched.value, 12))
  const analytics = computed(() => buildAnalytics(enriched.value, settings.value))
  const chargeTypeStats = computed(() => buildChargeTypeStats(enriched.value))
  const locations = computed(() =>
    [...new Set(records.value.map((r) => r.location).filter(Boolean))].sort(),
  )

  /* ------------------------------ 載入 ------------------------------ */

  async function load(): Promise<void> {
    loading.value = true
    loadError.value = ''
    try {
      const [s, r] = await Promise.all([settingsApi.get(), recordsApi.list()])
      settings.value = s
      records.value = r
      loaded.value = true
    } catch (e) {
      loadError.value = e instanceof ApiError ? e.message : '載入資料失敗'
    } finally {
      loading.value = false
    }
  }

  async function ensureLoaded(): Promise<void> {
    if (!loaded.value && !loading.value) await load()
  }

  /** 登出時清掉記憶體中的資料 */
  function clear(): void {
    settings.value = { ...DEFAULT_SETTINGS }
    records.value = []
    loaded.value = false
    loadError.value = ''
  }

  /* ------------------------------ 讀取 ------------------------------ */

  function getRecord(id: string): ChargingRecord | undefined {
    return records.value.find((r) => r.id === id)
  }

  /* ------------------------------ 寫入（皆為非同步，失敗時拋出 ApiError） ------------------------------ */

  async function addRecord(input: ChargingRecordInput): Promise<ChargingRecord> {
    const created = await recordsApi.create(input)
    records.value.push(created)
    return created
  }

  async function updateRecord(id: string, input: ChargingRecordInput): Promise<ChargingRecord> {
    const updated = await recordsApi.update(id, input)
    const i = records.value.findIndex((r) => r.id === id)
    if (i >= 0) records.value[i] = updated
    else records.value.push(updated)
    return updated
  }

  async function removeRecord(id: string): Promise<void> {
    await recordsApi.remove(id)
    records.value = records.value.filter((r) => r.id !== id)
  }

  async function updateSettings(next: VehicleSettings): Promise<void> {
    settings.value = await settingsApi.update(next)
  }

  async function clearRecords(): Promise<void> {
    await recordsApi.clear()
    records.value = []
  }

  /** 以給定資料整批取代伺服器上的資料，完成後重新載入以取得伺服器版本 */
  async function importState(state: PersistedState): Promise<number> {
    const res = await dataApi.import(state)
    loaded.value = false
    await load()
    if (loadError.value) throw new ApiError(0, loadError.value)
    return res.records
  }

  async function loadDemo(): Promise<void> {
    await importState(generateDemoData())
  }

  async function resetAll(): Promise<void> {
    await recordsApi.clear()
    settings.value = await settingsApi.update({ ...DEFAULT_SETTINGS })
    records.value = []
  }

  function exportJson(): string {
    const state: PersistedState = { version: 1, settings: settings.value, records: records.value }
    return JSON.stringify(state, null, 2)
  }

  return {
    settings,
    records,
    loaded,
    loading,
    loadError,
    sortedRecords,
    enriched,
    summary,
    monthly6,
    monthly12,
    analytics,
    chargeTypeStats,
    locations,
    load,
    ensureLoaded,
    clear,
    getRecord,
    addRecord,
    updateRecord,
    removeRecord,
    updateSettings,
    clearRecords,
    importState,
    loadDemo,
    resetAll,
    exportJson,
  }
})

<script setup lang="ts">
import { computed, reactive, ref, useId } from 'vue'
import { ApiError } from '@/api'
import FormField from '@/components/FormField.vue'
import Modal from '@/components/Modal.vue'
import NeonCard from '@/components/NeonCard.vue'
import NumberField from '@/components/NumberField.vue'
import { useChargingStore } from '@/stores/charging'
import type { PersistedState, VehicleSettings } from '@/types'
import { clearLegacyState, readLegacyState } from '@/utils/storage'

type Draft = { [K in keyof VehicleSettings]: VehicleSettings[K] | null }
type Pending = 'demo' | 'clear' | 'reset' | null

const store = useChargingStore()
const nameId = useId()
const fileInput = ref<HTMLInputElement | null>(null)
const form = reactive<Draft>({ ...store.settings })
const saved = ref(false)
const submitted = ref(false)
const saving = ref(false)
const pending = ref<Pending>(null)
const busy = ref(false)
const message = ref<{ kind: 'ok' | 'err'; text: string } | null>(null)
const legacy = ref<PersistedState | null>(readLegacyState())

const errors = computed(() => {
  const e: Partial<Record<keyof VehicleSettings, string>> = {}
  if (!form.name?.trim()) e.name = '請輸入車輛名稱'
  if (form.batteryCapacityKwh == null || form.batteryCapacityKwh <= 0) e.batteryCapacityKwh = '電池容量必須大於 0'
  if (form.initialOdometerKm == null || form.initialOdometerKm < 0) e.initialOdometerKm = '請輸入 0 以上的里程'
  if (form.initialSocPercent == null || form.initialSocPercent < 0 || form.initialSocPercent > 100) e.initialSocPercent = 'SOC 需介於 0–100%'
  return e
})
const serverErrors = ref<Record<string, string>>({})
const shown = computed(() => ({ ...(submitted.value ? errors.value : {}), ...serverErrors.value }))

function say(kind: 'ok' | 'err', text: string) {
  message.value = { kind, text }
}
function errText(e: unknown): string {
  return e instanceof ApiError ? e.message : '操作失敗，請稍後再試'
}

async function save() {
  submitted.value = true
  serverErrors.value = {}
  if (Object.keys(errors.value).length || saving.value) return
  saving.value = true
  try {
    await store.updateSettings({
      name: (form.name ?? '').trim(),
      batteryCapacityKwh: form.batteryCapacityKwh ?? 0,
      initialOdometerKm: form.initialOdometerKm ?? 0,
      initialSocPercent: form.initialSocPercent ?? 0,
    })
    saved.value = true
    setTimeout(() => (saved.value = false), 2000)
  } catch (e) {
    if (e instanceof ApiError) serverErrors.value = e.fieldErrors
    say('err', errText(e))
  } finally {
    saving.value = false
  }
}

function syncForm() {
  Object.assign(form, store.settings)
}

function exportData() {
  const blob = new Blob([store.exportJson()], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `voltpulse-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

/** 包裝會呼叫後端的動作：顯示忙碌狀態與結果 */
async function run(action: () => Promise<string>) {
  busy.value = true
  message.value = null
  try {
    say('ok', await action())
    syncForm()
  } catch (e) {
    say('err', errText(e))
  } finally {
    busy.value = false
  }
}

async function onImportFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  await run(async () => {
    let parsed: PersistedState
    try {
      parsed = JSON.parse(await file.text()) as PersistedState
    } catch {
      throw new ApiError(0, '檔案不是有效的 JSON')
    }
    if (parsed.version !== 1 || !Array.isArray(parsed.records) || !parsed.settings) {
      throw new ApiError(0, '檔案格式不符（需為本 App 匯出的 JSON）')
    }
    const n = await store.importState(parsed)
    return `已匯入 ${n} 筆紀錄（取代原有資料）`
  })
}

async function uploadLegacy() {
  const data = legacy.value
  if (!data) return
  await run(async () => {
    const n = await store.importState(data)
    clearLegacyState()
    legacy.value = null
    return `已把本機資料 ${n} 筆上傳到伺服器`
  })
}

const confirmText: Record<Exclude<Pending, null>, string> = {
  demo: '載入範例資料會取代伺服器上目前所有紀錄與車輛設定。',
  clear: '將刪除所有充電紀錄（車輛設定保留）。此動作無法復原。',
  reset: '將刪除所有紀錄並還原車輛設定為預設值。此動作無法復原。',
}

async function runPending() {
  const kind = pending.value
  pending.value = null
  if (!kind) return
  await run(async () => {
    if (kind === 'demo') {
      await store.loadDemo()
      return '已載入範例資料'
    }
    if (kind === 'clear') {
      await store.clearRecords()
      return '已清除所有紀錄'
    }
    await store.resetAll()
    return '已重設全部資料'
  })
}

function ask(kind: Exclude<Pending, null>) {
  if (kind === 'demo' && store.records.length === 0) {
    pending.value = 'demo'
    runPending()
    return
  }
  pending.value = kind
}
</script>

<template>
  <div>
    <div class="page-title">
      <div>
        <h1>SETTINGS</h1>
        <p>車輛參數與資料管理</p>
      </div>
    </div>

    <div class="cols">
      <NeonCard title="車輛設定" subtitle="電池容量用於以 SOC 差推估耗電與能耗">
        <form class="fields" novalidate @submit.prevent="save">
          <FormField label="車輛名稱" :for-id="nameId" required :error="shown.name">
            <input :id="nameId" v-model="form.name" type="text" maxlength="40" />
          </FormField>
          <NumberField v-model="form.batteryCapacityKwh" label="電池可用容量" required unit="kWh" step="0.1" :error="shown.batteryCapacityKwh" hint="Model Y Performance 約 75–78 kWh" />
          <NumberField v-model="form.initialOdometerKm" label="初始里程" required unit="km" step="1" :error="shown.initialOdometerKm" hint="累積行駛距離 = 目前總里程 − 初始里程" />
          <NumberField v-model="form.initialSocPercent" label="初始 SOC" required unit="%" step="1" :error="shown.initialSocPercent" hint="第一筆紀錄用它推估耗電" />
          <div class="row">
            <button class="btn primary" type="submit" :disabled="saving">{{ saving ? '儲存中…' : '儲存設定' }}</button>
            <span v-if="saved" class="ok">✓ 已儲存</span>
          </div>
        </form>
      </NeonCard>

      <NeonCard title="資料管理" subtitle="資料存放在後端的 SQLite 資料庫">
        <div class="data">
          <div v-if="legacy" class="legacy">
            <p>偵測到這個瀏覽器還有舊的本機資料（{{ legacy.records.length }} 筆紀錄）。</p>
            <button class="btn" type="button" :disabled="busy" @click="uploadLegacy">上傳到伺服器</button>
            <p class="hint">上傳會取代伺服器上現有的資料。</p>
          </div>
          <div>
            <button class="btn" type="button" :disabled="busy" @click="ask('demo')">載入範例資料</button>
            <p>產生約 5 個月、17 筆的示範紀錄，方便預覽圖表。</p>
          </div>
          <div>
            <div class="btns">
              <button class="btn" type="button" :disabled="store.records.length === 0" @click="exportData">匯出 JSON</button>
              <button class="btn" type="button" :disabled="busy" @click="fileInput?.click()">匯入 JSON</button>
            </div>
            <input ref="fileInput" type="file" accept="application/json,.json" hidden @change="onImportFile" />
            <p>匯出作為備份；匯入會取代伺服器上現有的資料。</p>
          </div>
          <div class="btns">
            <button class="btn danger" type="button" :disabled="busy || store.records.length === 0" @click="ask('clear')">清除所有紀錄</button>
            <button class="btn danger" type="button" :disabled="busy" @click="ask('reset')">重設全部</button>
          </div>
          <p v-if="message" class="msg" :class="message.kind" role="status">{{ message.text }}</p>
        </div>
      </NeonCard>
    </div>

    <Modal v-if="pending" title="請確認" @close="pending = null">
      <p class="confirm">{{ confirmText[pending] }}</p>
      <template #footer>
        <button class="btn ghost" type="button" @click="pending = null">取消</button>
        <button class="btn danger" type="button" @click="runPending">確認</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.cols { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr)); align-items: start; }
.fields { display: grid; gap: 16px; }
.row { display: flex; align-items: center; gap: 14px; }
.ok { color: var(--emerald); font-size: 0.85rem; text-shadow: 0 0 8px var(--emerald); }
.data { display: grid; gap: 18px; }
.data p { margin: 6px 0 0; font-size: 0.78rem; color: var(--muted); }
.btns { display: flex; gap: 10px; flex-wrap: wrap; }
.legacy { padding: 12px 14px; border: 1px dashed rgba(0, 240, 255, 0.4); border-radius: 12px; }
.legacy p { margin: 0 0 10px; font-size: 0.85rem; color: var(--text); }
.legacy .hint { margin: 8px 0 0; font-size: 0.75rem; color: var(--muted); }
.msg { margin: 0; font-size: 0.85rem; }
.msg.ok { color: var(--emerald); }
.msg.err { color: var(--coral); }
.confirm { margin: 0; line-height: 1.7; }
</style>

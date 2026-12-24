<script setup lang="ts">
import { computed, nextTick, reactive, ref, useId, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ApiError } from '@/api'
import AnimatedNumber from '@/components/AnimatedNumber.vue'
import ChargeTypeTags from '@/components/ChargeTypeTags.vue'
import ComboInput from '@/components/ComboInput.vue'
import FormField from '@/components/FormField.vue'
import NeonCard from '@/components/NeonCard.vue'
import NumberField from '@/components/NumberField.vue'
import SocBar from '@/components/SocBar.vue'
import SocField from '@/components/SocField.vue'
import { useChargingStore } from '@/stores/charging'
import type { ChargingRecordDraft, RecordFormErrors, RecordPreview } from '@/types'
import { calcDrive, findNeighbors, round } from '@/utils/calc'
import { fmtNum, toLocalInput } from '@/utils/format'
import { draftToInput, validateDraft } from '@/utils/validation'

/** 編輯模式由路由帶入；新增模式為 undefined */
const props = defineProps<{ id?: string }>()

const store = useChargingStore()
const router = useRouter()
const editing = props.id ? store.getRecord(props.id) : undefined
const isEdit = !!editing
if (props.id && !editing) router.replace('/history')

function initialDraft(): ChargingRecordDraft {
  if (editing) {
    const { chargedAt, odometerKm, socBefore, socAfter, energyKwh, costNtd, chargeType, location, note } = editing
    return { chargedAt, odometerKm, socBefore, socAfter, energyKwh, costNtd, chargeType, location, note }
  }
  // 新增：自動帶入上一次的里程與充電後 SOC，減少重複輸入
  const now = toLocalInput()
  const prev = findNeighbors(store.sortedRecords, now).previous
  const socBefore = prev?.socAfter ?? store.settings.initialSocPercent
  return {
    chargedAt: now,
    odometerKm: prev?.odometerKm ?? store.settings.initialOdometerKm,
    socBefore,
    socAfter: socBefore >= 80 ? 100 : 80,
    energyKwh: null,
    costNtd: null,
    chargeType: null,
    location: '',
    note: '',
  }
}

const draft = reactive<ChargingRecordDraft>(initialDraft())
const submitted = ref(false)
const saving = ref(false)
const serverError = ref('')
const serverFieldErrors = ref<Record<string, string>>({})
watch(draft, () => {
  serverFieldErrors.value = {}
  serverError.value = ''
})
const dateId = useId()
const locId = useId()
const noteId = useId()

/* 依「充電時間」找前後相鄰紀錄，決定基準里程 / SOC 與驗證範圍 */
const neighbors = computed(() => findNeighbors(store.sortedRecords, draft.chargedAt, props.id))
const prevOdo = computed(() => neighbors.value.previous?.odometerKm ?? store.settings.initialOdometerKm)
const prevSoc = computed(() => neighbors.value.previous?.socAfter ?? store.settings.initialSocPercent)

/** 「本次新增里程」與總里程雙向連動，使用者只需輸入新增的里程 */
const tripKm = computed<number | null>({
  get: () => (draft.odometerKm == null ? null : round(draft.odometerKm - prevOdo.value, 1)),
  set: (v) => {
    draft.odometerKm = v == null ? null : round(prevOdo.value + v, 1)
  },
})

const allErrors = computed(() =>
  validateDraft(draft, {
    previousOdometerKm: prevOdo.value,
    nextOdometerKm: neighbors.value.next?.odometerKm ?? null,
  }),
)
const errors = computed<RecordFormErrors>(() => ({
  ...(submitted.value ? allErrors.value : {}),
  ...serverFieldErrors.value,
}))

const preview = computed<RecordPreview>(() => {
  const cap = store.settings.batteryCapacityKwh
  const drive =
    draft.odometerKm == null
      ? null
      : calcDrive({
          previousOdometerKm: prevOdo.value,
          previousSocAfter: prevSoc.value,
          odometerKm: draft.odometerKm,
          socBefore: draft.socBefore,
          batteryCapacityKwh: cap,
        })
  return {
    intervalKm: drive?.intervalKm ?? null,
    consumedKwh: drive?.consumedKwh ?? null,
    efficiencyKwhPer100Km: drive?.efficiency ?? null,
    costPerKwh: draft.costNtd != null && draft.energyKwh ? draft.costNtd / draft.energyKwh : null,
    estimatedChargedKwh: draft.socAfter > draft.socBefore ? ((draft.socAfter - draft.socBefore) / 100) * cap : null,
  }
})

const socWarning = computed(() =>
  prevSoc.value <= draft.socBefore ? '充電前 SOC 不低於上次充電後 SOC，無法推估耗電與能耗。' : '',
)
const energyWarning = computed(() => {
  const est = preview.value.estimatedChargedKwh
  if (draft.energyKwh == null || est == null || est <= 0) return ''
  const ratio = draft.energyKwh / est
  return ratio < 0.85 || ratio > 1.4
    ? `輸入電量與 SOC 差推估值（約 ${fmtNum(est, 1)} kWh）差異較大，請確認。`
    : ''
})

async function submit() {
  if (saving.value) return
  submitted.value = true
  if (Object.keys(allErrors.value).length > 0) {
    nextTick(() => document.querySelector('.invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    return
  }
  const input = draftToInput(draft)
  if (!input) return

  saving.value = true
  serverError.value = ''
  try {
    const saved = props.id ? await store.updateRecord(props.id, input) : await store.addRecord(input)
    await router.push({ name: 'history', query: { highlight: saved.id } })
  } catch (e) {
    if (!(e instanceof ApiError)) throw e
    serverFieldErrors.value = e.fieldErrors
    serverError.value = e.message
    nextTick(() => document.querySelector('.invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div>
    <div class="page-title">
      <div>
        <h1>{{ isEdit ? 'EDIT RECORD' : 'NEW CHARGE' }}</h1>
      </div>
    </div>

    <form class="layout" novalidate @submit.prevent="submit">
      <div class="col-form">
        <NeonCard title="A · 基本資訊">
          <div class="fields two">
            <FormField label="充電日期時間" :for-id="dateId" required :error="errors.chargedAt">
              <input :id="dateId" v-model="draft.chargedAt" type="datetime-local" />
            </FormField>
            <NumberField v-model="draft.odometerKm" label="目前總里程（km）" required unit="km" step="1" :min="0" :error="errors.odometerKm">
              <template #action>
                <button class="chip" type="button" @click="draft.odometerKm = prevOdo">↺ 上次 {{ fmtNum(prevOdo) }}</button>
              </template>
            </NumberField>
            <NumberField v-model="tripKm" label="本次新增里程（選填）" unit="km" step="0.1" hint="輸入新增里程，會自動換算成總里程" />
          </div>
        </NeonCard>

        <NeonCard title="B · 電池電量">
          <template #action>
            <span class="gain-tag">本次充入 +{{ Math.max(0, draft.socAfter - draft.socBefore) }}%</span>
          </template>
          <div class="fields">
            <SocField v-model="draft.socBefore" label="充電前 SOC" required :error="errors.socBefore" :hint="socWarning">
              <template #action>
                <button class="chip" type="button" @click="draft.socBefore = prevSoc">↺ 上次充電後 {{ prevSoc }}%</button>
              </template>
            </SocField>
            <SocField v-model="draft.socAfter" label="充電後 SOC" tone="emerald" required :error="errors.socAfter" />
            <SocBar :before="draft.socBefore" :after="draft.socAfter" />
          </div>
        </NeonCard>

        <NeonCard title="C · 充電資訊">
          <div class="fields two">
            <NumberField v-model="draft.energyKwh" label="充電輸入電量（kWh）" required unit="kWh" step="0.1" :min="0" :error="errors.energyKwh" :hint="energyWarning" />
            <NumberField v-model="draft.costNtd" label="充電費用（NT$）" unit="NT$" step="1" :min="0" :error="errors.costNtd" />
            <FormField class="span-all" label="充電類型" required :error="errors.chargeType">
              <ChargeTypeTags v-model="draft.chargeType" label="充電類型" />
            </FormField>
            <FormField class="span-all" label="充電地點" :for-id="locId">
              <ComboInput :id="locId" v-model="draft.location" :options="store.locations" :maxlength="60" placeholder="例如：台北內湖 Supercharger" />
            </FormField>
          </div>
        </NeonCard>

        <NeonCard title="D · 備註">
          <FormField label="備註" :for-id="noteId">
            <textarea :id="noteId" v-model="draft.note" maxlength="300" placeholder="選填" />
          </FormField>
        </NeonCard>
      </div>

      <aside class="col-preview">
        <NeonCard title="系統自動計算預覽" class="preview">
          <ul class="pv">
            <li>
              <span>區間行駛里程</span>
              <b><AnimatedNumber :value="preview.intervalKm" :decimals="1" :duration="500" /><small>km</small></b>
            </li>
            <li>
              <span>SOC 推估耗電</span>
              <b><AnimatedNumber :value="preview.consumedKwh" :decimals="1" :duration="500" /><small>kWh</small></b>
            </li>
            <li class="hl">
              <span>平均能耗</span>
              <b><AnimatedNumber :value="preview.efficiencyKwhPer100Km" :decimals="2" :duration="500" /><small>kWh/100km</small></b>
            </li>
            <li class="minor">
              <span>SOC 推估充入</span>
              <b><AnimatedNumber :value="preview.estimatedChargedKwh" :decimals="1" :duration="500" /><small>kWh</small></b>
            </li>
            <li class="minor">
              <span>本次電價</span>
              <b><AnimatedNumber :value="preview.costPerKwh" :decimals="2" :duration="500" /><small>NT$/kWh</small></b>
            </li>
          </ul>
          <p class="basis">基準：上一筆 {{ fmtNum(prevOdo) }} km，充電後 {{ prevSoc }}%；電池容量 {{ store.settings.batteryCapacityKwh }} kWh</p>
          <p v-if="serverError" class="submit-err" role="alert">{{ serverError }}</p>
          <p v-else-if="Object.keys(errors).length" class="submit-err" role="alert">請修正標示的欄位後再儲存。</p>
          <div class="actions">
            <button class="btn primary save" type="submit" :disabled="saving">{{ saving ? '儲存中…' : isEdit ? '儲存變更' : '儲存紀錄' }}</button>
            <button class="btn ghost" type="button" @click="router.back()">取消</button>
          </div>
        </NeonCard>
      </aside>
    </form>
  </div>
</template>

<style scoped>
.layout { display: grid; gap: 16px; grid-template-columns: 1fr; align-items: start; }
.col-form { display: grid; gap: 16px; }
.fields { display: grid; gap: 16px; }
.fields.two { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
.span-all { grid-column: 1 / -1; }
.preview { position: sticky; top: 76px; }
.gain-tag { font-family: var(--font-display); font-size: 0.78rem; color: var(--emerald); }
.pv { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.pv li { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 10px 0; border-bottom: 1px solid rgba(148, 163, 184, 0.15); font-size: 0.85rem; color: var(--muted); }
.pv b { font-family: var(--font-display); font-weight: 700; font-size: 1.2rem; color: var(--text); white-space: nowrap; }
.pv small { margin-left: 5px; font-family: var(--font-body); font-size: 0.68rem; font-weight: 400; color: var(--muted); }
.pv li.hl b { font-size: 1.6rem; color: var(--cyan); text-shadow: 0 0 18px rgba(0, 240, 255, 0.42); }
.pv li.minor b { font-size: 0.95rem; color: var(--muted); }
.basis { margin: 10px 0 0; font-size: 0.72rem; color: var(--muted); }
.submit-err { margin: 10px 0 0; font-size: 0.8rem; color: var(--coral); }
.actions { display: flex; gap: 10px; margin-top: 16px; }
.save { flex: 1; padding: 12px; font-size: 1rem; }
@media (min-width: 900px) {
  .layout { grid-template-columns: minmax(0, 1fr) 340px; }
}
</style>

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
import { t } from '@/i18n'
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
  prevSoc.value <= draft.socBefore ? t('add.socWarning') : '',
)
const energyWarning = computed(() => {
  const est = preview.value.estimatedChargedKwh
  if (draft.energyKwh == null || est == null || est <= 0) return ''
  const ratio = draft.energyKwh / est
  return ratio < 0.85 || ratio > 1.4
    ? t('add.energyWarning', { value: fmtNum(est, 1) })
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
        <h1>{{ isEdit ? t('add.titleEdit') : t('add.titleNew') }}</h1>
      </div>
    </div>

    <form class="layout" novalidate @submit.prevent="submit">
      <div class="col-form">
        <NeonCard :title="t('add.sectionA')">
          <div class="fields two">
            <FormField :label="t('add.chargedAt')" :for-id="dateId" required :error="errors.chargedAt">
              <input :id="dateId" v-model="draft.chargedAt" type="datetime-local" />
            </FormField>
            <NumberField v-model="draft.odometerKm" :label="t('add.odometer')" required unit="km" step="1" :min="0" :error="errors.odometerKm">
              <template #action>
                <button class="chip" type="button" @click="draft.odometerKm = prevOdo">{{ t('add.previousChip', { value: fmtNum(prevOdo) }) }}</button>
              </template>
            </NumberField>
            <NumberField v-model="tripKm" :label="t('add.trip')" unit="km" step="0.1" :hint="t('add.tripHint')" />
          </div>
        </NeonCard>

        <NeonCard :title="t('add.sectionB')">
          <template #action>
            <span class="gain-tag">{{ t('add.gainTag', { value: Math.max(0, draft.socAfter - draft.socBefore) }) }}</span>
          </template>
          <div class="fields">
            <SocField v-model="draft.socBefore" :label="t('add.socBefore')" required :error="errors.socBefore" :hint="socWarning">
              <template #action>
                <button class="chip" type="button" @click="draft.socBefore = prevSoc">{{ t('add.afterLastChip', { value: prevSoc }) }}</button>
              </template>
            </SocField>
            <SocField v-model="draft.socAfter" :label="t('add.socAfter')" tone="emerald" required :error="errors.socAfter" />
            <SocBar :before="draft.socBefore" :after="draft.socAfter" />
          </div>
        </NeonCard>

        <NeonCard :title="t('add.sectionC')">
          <div class="fields two">
            <NumberField v-model="draft.energyKwh" :label="t('add.energy')" required unit="kWh" step="0.1" :min="0" :error="errors.energyKwh" :hint="energyWarning" />
            <NumberField v-model="draft.costNtd" :label="t('add.cost')" unit="NT$" step="1" :min="0" :error="errors.costNtd" />
            <FormField class="span-all" :label="t('add.chargeType')" required :error="errors.chargeType">
              <ChargeTypeTags v-model="draft.chargeType" :label="t('add.chargeType')" />
            </FormField>
            <FormField class="span-all" :label="t('add.location')" :for-id="locId">
              <ComboInput :id="locId" v-model="draft.location" :options="store.locations" :maxlength="60" :placeholder="t('add.locationPlaceholder')" />
            </FormField>
          </div>
        </NeonCard>

        <NeonCard :title="t('add.sectionD')">
          <FormField :label="t('add.note')" :for-id="noteId">
            <textarea :id="noteId" v-model="draft.note" maxlength="300" :placeholder="t('add.notePlaceholder')" />
          </FormField>
        </NeonCard>
      </div>

      <aside class="col-preview">
        <NeonCard :title="t('add.preview')" class="preview">
          <ul class="pv">
            <li>
              <span>{{ t('add.pvDistance') }}</span>
              <b><AnimatedNumber :value="preview.intervalKm" :decimals="1" :duration="500" /><small>km</small></b>
            </li>
            <li>
              <span>{{ t('add.pvConsumed') }}</span>
              <b><AnimatedNumber :value="preview.consumedKwh" :decimals="1" :duration="500" /><small>kWh</small></b>
            </li>
            <li class="hl">
              <span>{{ t('add.pvEfficiency') }}</span>
              <b><AnimatedNumber :value="preview.efficiencyKwhPer100Km" :decimals="2" :duration="500" /><small>kWh/100km</small></b>
            </li>
            <li class="minor">
              <span>{{ t('add.pvIntoBattery') }}</span>
              <b><AnimatedNumber :value="preview.estimatedChargedKwh" :decimals="1" :duration="500" /><small>kWh</small></b>
            </li>
            <li class="minor">
              <span>{{ t('add.pvPrice') }}</span>
              <b><AnimatedNumber :value="preview.costPerKwh" :decimals="2" :duration="500" /><small>NT$/kWh</small></b>
            </li>
          </ul>
          <p class="basis">{{ t('add.basis', { odo: fmtNum(prevOdo), soc: prevSoc, capacity: store.settings.batteryCapacityKwh }) }}</p>
          <p v-if="serverError" class="submit-err" role="alert">{{ serverError }}</p>
          <p v-else-if="Object.keys(errors).length" class="submit-err" role="alert">{{ t('add.fixFields') }}</p>
          <div class="actions">
            <button class="btn primary save" type="submit" :disabled="saving">{{ saving ? t('add.saving') : isEdit ? t('add.saveEdit') : t('add.saveNew') }}</button>
            <button class="btn ghost" type="button" @click="router.back()">{{ t('common.cancel') }}</button>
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

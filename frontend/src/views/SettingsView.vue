<script setup lang="ts">
import { computed, reactive, ref, useId } from 'vue'
import { ApiError } from '@/api'
import FormField from '@/components/FormField.vue'
import LocaleSwitch from '@/components/LocaleSwitch.vue'
import Modal from '@/components/Modal.vue'
import NeonCard from '@/components/NeonCard.vue'
import NumberField from '@/components/NumberField.vue'
import { t } from '@/i18n'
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
  if (!form.name?.trim()) e.name = t('settings.errName')
  if (form.batteryCapacityKwh == null || form.batteryCapacityKwh <= 0) e.batteryCapacityKwh = t('settings.errCapacity')
  if (form.initialOdometerKm == null || form.initialOdometerKm < 0) e.initialOdometerKm = t('settings.errOdometer')
  if (form.initialSocPercent == null || form.initialSocPercent < 0 || form.initialSocPercent > 100) e.initialSocPercent = t('settings.errSoc')
  return e
})
const serverErrors = ref<Record<string, string>>({})
const shown = computed(() => ({ ...(submitted.value ? errors.value : {}), ...serverErrors.value }))

function say(kind: 'ok' | 'err', text: string) {
  message.value = { kind, text }
}
function errText(e: unknown): string {
  return e instanceof ApiError ? e.message : t('errors.actionFailed')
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
      throw new ApiError(0, t('settings.badJson'))
    }
    if (parsed.version !== 1 || !Array.isArray(parsed.records) || !parsed.settings) {
      throw new ApiError(0, t('settings.badFormat'))
    }
    const n = await store.importState(parsed)
    return t('settings.doneImport', { count: n })
  })
}

async function uploadLegacy() {
  const data = legacy.value
  if (!data) return
  await run(async () => {
    const n = await store.importState(data)
    clearLegacyState()
    legacy.value = null
    return t('settings.doneLegacy', { count: n })
  })
}

const confirmText: Record<Exclude<Pending, null>, () => string> = {
  demo: () => t('settings.confirmDemo'),
  clear: () => t('settings.confirmClear'),
  reset: () => t('settings.confirmReset'),
}

async function runPending() {
  const kind = pending.value
  pending.value = null
  if (!kind) return
  await run(async () => {
    if (kind === 'demo') {
      await store.loadDemo()
      return t('settings.doneDemo')
    }
    if (kind === 'clear') {
      await store.clearRecords()
      return t('settings.doneClear')
    }
    await store.resetAll()
    return t('settings.doneReset')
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
        <p>{{ t('settings.subtitle') }}</p>
      </div>
    </div>

    <div class="cols">
      <NeonCard :title="t('settings.language')" :subtitle="t('settings.languageSub')">
        <LocaleSwitch />
      </NeonCard>

      <NeonCard :title="t('settings.vehicle')" :subtitle="t('settings.vehicleSub')">
        <form class="fields" novalidate @submit.prevent="save">
          <FormField :label="t('settings.name')" :for-id="nameId" required :error="shown.name">
            <input :id="nameId" v-model="form.name" type="text" maxlength="40" />
          </FormField>
          <NumberField v-model="form.initialOdometerKm" :label="t('settings.initialOdometer')" required unit="km" step="1" :error="shown.initialOdometerKm" :hint="t('settings.initialOdometerHint')" />
          <NumberField v-model="form.initialSocPercent" :label="t('settings.initialSoc')" required unit="%" step="1" :error="shown.initialSocPercent" :hint="t('settings.initialSocHint')" />
          <div class="row">
            <button class="btn primary" type="submit" :disabled="saving">{{ saving ? t('settings.saving') : t('settings.save') }}</button>
            <span v-if="saved" class="ok">{{ t('settings.saved') }}</span>
          </div>
        </form>
      </NeonCard>

      <NeonCard :title="t('settings.data')" :subtitle="t('settings.dataSub')">
        <div class="data">
          <div v-if="legacy" class="legacy">
            <p>{{ t('settings.legacyFound', { count: legacy.records.length }) }}</p>
            <button class="btn" type="button" :disabled="busy" @click="uploadLegacy">{{ t('settings.legacyUpload') }}</button>
            <p class="hint">{{ t('settings.legacyHint') }}</p>
          </div>
          <div>
            <button class="btn" type="button" :disabled="busy" @click="ask('demo')">{{ t('settings.demoButton') }}</button>
            <p>{{ t('settings.demoHint') }}</p>
          </div>
          <div>
            <div class="btns">
              <button class="btn" type="button" :disabled="store.records.length === 0" @click="exportData">{{ t('settings.export') }}</button>
              <button class="btn" type="button" :disabled="busy" @click="fileInput?.click()">{{ t('settings.import') }}</button>
            </div>
            <input ref="fileInput" type="file" accept="application/json,.json" hidden @change="onImportFile" />
            <p>{{ t('settings.exportHint') }}</p>
          </div>
          <div class="btns">
            <button class="btn danger" type="button" :disabled="busy || store.records.length === 0" @click="ask('clear')">{{ t('settings.clear') }}</button>
            <button class="btn danger" type="button" :disabled="busy" @click="ask('reset')">{{ t('settings.reset') }}</button>
          </div>
          <p v-if="message" class="msg" :class="message.kind" role="status">{{ message.text }}</p>
        </div>
      </NeonCard>
    </div>

    <Modal v-if="pending" :title="t('settings.confirmTitle')" @close="pending = null">
      <p class="confirm">{{ confirmText[pending]() }}</p>
      <template #footer>
        <button class="btn ghost" type="button" @click="pending = null">{{ t('common.cancel') }}</button>
        <button class="btn danger" type="button" @click="runPending">{{ t('common.confirm') }}</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
/* 每張卡片固定獨佔一列；寬螢幕限制寬度，表單才不會被拉得太長 */
.cols { display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr); max-width: 760px; }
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

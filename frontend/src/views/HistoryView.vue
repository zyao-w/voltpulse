<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api'
import ChargeTypeBadge from '@/components/ChargeTypeBadge.vue'
import Modal from '@/components/Modal.vue'
import { useChargingStore } from '@/stores/charging'
import type { EnrichedRecord, HistoryQuery } from '@/types'
import { CHARGE_TYPES, CHARGE_TYPE_MAP } from '@/utils/constants'
import { fmtDateShort, fmtDateTime, fmtMoney, fmtNum } from '@/utils/format'

const store = useChargingStore()
const route = useRoute()
const router = useRouter()

const query = reactive<HistoryQuery>({ sort: 'desc', type: 'all' })
const selected = ref<EnrichedRecord | null>(null)
const toDelete = ref<EnrichedRecord | null>(null)
const deleting = ref(false)
const deleteError = ref('')
const highlightId = computed(() => (typeof route.query.highlight === 'string' ? route.query.highlight : ''))

/** store.enriched 為舊 → 新；依篩選與排序產生列表 */
const list = computed(() => {
  const filtered = store.enriched.filter((r) => query.type === 'all' || r.chargeType === query.type)
  return query.sort === 'desc' ? [...filtered].reverse() : filtered
})

onMounted(() => {
  if (!highlightId.value) return
  nextTick(() => document.getElementById(`rec-${highlightId.value}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
  // 清掉 query，避免重新整理時再次高亮
  setTimeout(() => router.replace({ name: 'history' }), 2500)
})

function edit(r: EnrichedRecord) {
  selected.value = null
  router.push({ name: 'edit', params: { id: r.id } })
}
function askDelete(r: EnrichedRecord) {
  selected.value = null
  deleteError.value = ''
  toDelete.value = r
}
async function confirmDelete() {
  const target = toDelete.value
  if (!target || deleting.value) return
  deleting.value = true
  deleteError.value = ''
  try {
    await store.removeRecord(target.id)
    toDelete.value = null
  } catch (e) {
    deleteError.value = e instanceof ApiError ? e.message : '刪除失敗，請稍後再試'
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <div>
    <div class="page-title">
      <div>
        <h1>HISTORY</h1>
        <p>共 {{ store.records.length }} 筆充電紀錄</p>
      </div>
      <RouterLink to="/add" class="btn primary">＋ 新增充電紀錄</RouterLink>
    </div>

    <div class="toolbar">
      <div class="filters" role="group" aria-label="依充電類型篩選">
        <button class="pill" :class="{ on: query.type === 'all' }" type="button" @click="query.type = 'all'">全部</button>
        <button
          v-for="t in CHARGE_TYPES"
          :key="t.value"
          class="pill"
          :class="{ on: query.type === t.value }"
          :style="{ '--c': t.color }"
          type="button"
          @click="query.type = t.value"
        >{{ t.shortLabel }}</button>
      </div>
      <button class="btn small ghost" type="button" @click="query.sort = query.sort === 'desc' ? 'asc' : 'desc'">
        日期 {{ query.sort === 'desc' ? '新 → 舊 ↓' : '舊 → 新 ↑' }}
      </button>
    </div>

    <div v-if="store.records.length === 0" class="empty-state">
      <h3>還沒有充電紀錄</h3>
      <RouterLink to="/add" class="btn primary">＋ 新增充電紀錄</RouterLink>
    </div>
    <div v-else-if="list.length === 0" class="empty-state"><h3>沒有符合條件的紀錄</h3></div>

    <TransitionGroup v-else name="list" tag="div" class="list">
      <article v-for="r in list" :id="`rec-${r.id}`" :key="r.id" class="rec" :class="{ hl: r.id === highlightId }" :style="{ '--c': CHARGE_TYPE_MAP[r.chargeType].color }">
        <div class="rec-head">
          <span class="date">{{ fmtDateShort(r.chargedAt) }}<small>{{ r.chargedAt.slice(11, 16) }}</small></span>
          <ChargeTypeBadge :type="r.chargeType" />
          <span class="loc">{{ r.location }}</span>
          <span class="cost">{{ fmtMoney(r.costNtd) }}</span>
        </div>
        <dl class="rec-grid">
          <div><dt>總里程</dt><dd>{{ fmtNum(r.odometerKm) }} km</dd></div>
          <div><dt>區間里程</dt><dd>{{ fmtNum(r.metrics.intervalKm, 1) }} km</dd></div>
          <div><dt>SOC</dt><dd>{{ r.socBefore }}% → {{ r.socAfter }}%</dd></div>
          <div><dt>充入電量</dt><dd>{{ fmtNum(r.energyKwh, 1) }} kWh</dd></div>
          <div><dt>能耗</dt><dd class="eff">{{ fmtNum(r.metrics.efficiencyKwhPer100Km, 2) }}<small v-if="r.metrics.efficiencyKwhPer100Km != null"> kWh/100km</small></dd></div>
        </dl>
        <div class="rec-actions">
          <button class="btn small ghost" type="button" @click="selected = r">詳細</button>
          <button class="btn small" type="button" @click="edit(r)">編輯</button>
          <button class="btn small danger" type="button" @click="askDelete(r)">刪除</button>
        </div>
      </article>
    </TransitionGroup>

    <Modal v-if="selected" title="充電紀錄詳細" @close="selected = null">
      <dl class="detail">
        <div><dt>日期時間</dt><dd>{{ fmtDateTime(selected.chargedAt) }}</dd></div>
        <div><dt>充電類型</dt><dd><ChargeTypeBadge :type="selected.chargeType" /> {{ CHARGE_TYPE_MAP[selected.chargeType].label }}</dd></div>
        <div><dt>充電地點</dt><dd>{{ selected.location || '—' }}</dd></div>
        <div><dt>目前總里程</dt><dd>{{ fmtNum(selected.odometerKm) }} km</dd></div>
        <div><dt>上一筆里程</dt><dd>{{ fmtNum(selected.metrics.previousOdometerKm) }} km</dd></div>
        <div><dt>區間行駛里程</dt><dd>{{ fmtNum(selected.metrics.intervalKm, 1) }} km</dd></div>
        <div><dt>SOC（充電前 → 後）</dt><dd>{{ selected.socBefore }}% → {{ selected.socAfter }}%（+{{ selected.metrics.socGained }}）</dd></div>
        <div><dt>上次充電後 SOC</dt><dd>{{ selected.metrics.previousSocAfter }}%</dd></div>
        <div><dt>SOC 推估耗電</dt><dd>{{ fmtNum(selected.metrics.consumedKwh, 1) }} kWh</dd></div>
        <div><dt>平均能耗</dt><dd>{{ fmtNum(selected.metrics.efficiencyKwhPer100Km, 2) }} kWh/100km</dd></div>
        <div><dt>充電輸入電量</dt><dd>{{ fmtNum(selected.energyKwh, 1) }} kWh</dd></div>
        <div><dt>充電費用</dt><dd>{{ fmtMoney(selected.costNtd) }}</dd></div>
        <div><dt>電價</dt><dd>{{ selected.metrics.costPerKwh == null ? '—' : `NT$${fmtNum(selected.metrics.costPerKwh, 2)}/kWh` }}</dd></div>
        <div class="wide"><dt>備註</dt><dd>{{ selected.note || '—' }}</dd></div>
      </dl>
      <template #footer>
        <button class="btn danger" type="button" @click="askDelete(selected)">刪除</button>
        <button class="btn primary" type="button" @click="edit(selected)">編輯</button>
      </template>
    </Modal>

    <Modal v-if="toDelete" title="刪除紀錄" @close="toDelete = null">
      <p class="confirm">確定要刪除 {{ fmtDateTime(toDelete.chargedAt) }}（{{ fmtNum(toDelete.odometerKm) }} km）這筆紀錄嗎？此動作無法復原。</p>
      <p v-if="deleteError" class="del-err" role="alert">{{ deleteError }}</p>
      <template #footer>
        <button class="btn ghost" type="button" @click="toDelete = null">取消</button>
        <button class="btn danger" type="button" :disabled="deleting" @click="confirmDelete">{{ deleting ? '刪除中…' : '確認刪除' }}</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.toolbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
.filters { display: flex; gap: 8px; flex-wrap: wrap; }
.pill {
  --c: var(--cyan);
  padding: 6px 16px;
  font: inherit;
  font-size: 0.82rem;
  color: var(--muted);
  background: transparent;
  border: 1px solid rgba(127, 147, 173, 0.35);
  border-radius: 99px;
  cursor: pointer;
  transition: all 0.2s;
}
.pill:hover { color: var(--text); }
.pill.on { color: var(--c); border-color: var(--c); background: color-mix(in srgb, var(--c) 12%, transparent); box-shadow: 0 0 14px color-mix(in srgb, var(--c) 40%, transparent); }

.list { display: grid; gap: 12px; position: relative; }
.rec {
  --c: var(--cyan);
  position: relative;
  padding: 14px 16px 12px 20px;
  border-radius: 12px;
  background: linear-gradient(160deg, rgba(16, 25, 43, 0.88) 0%, rgba(9, 15, 27, 0.92) 100%);
  border: 1px solid var(--line);
  transition: border-color 0.2s, box-shadow 0.2s;
}
.rec::before { content: ''; position: absolute; left: 0; top: 10px; bottom: 10px; width: 3px; border-radius: 3px; background: var(--c); box-shadow: 0 0 10px var(--c); }
.rec:hover { border-color: color-mix(in srgb, var(--c) 55%, transparent); box-shadow: 0 0 20px color-mix(in srgb, var(--c) 18%, transparent); }
.rec.hl { animation: flash 2.4s ease-out; }
.rec-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.date { font-family: var(--font-display); font-weight: 700; font-size: 1.05rem; }
.date small { margin-left: 8px; font-family: var(--font-body); font-weight: 400; font-size: 0.72rem; color: var(--muted); }
.loc { flex: 1; min-width: 0; color: var(--muted); font-size: 0.8rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cost { margin-left: auto; font-family: var(--font-display); font-weight: 700; color: #fff; }
.rec-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px 16px; margin: 12px 0 10px; }
.rec-grid dt { font-size: 0.7rem; color: var(--muted); }
.rec-grid dd { margin: 2px 0 0; font-size: 0.9rem; font-weight: 600; }
.rec-grid .eff { color: var(--emerald); }
.rec-grid small { font-weight: 400; font-size: 0.65rem; color: var(--muted); }
.rec-actions { display: flex; gap: 8px; justify-content: flex-end; }

.list-enter-active, .list-leave-active { transition: all 0.3s; }
.list-enter-from, .list-leave-to { opacity: 0; transform: translateX(-16px); }
.list-leave-active { position: absolute; width: 100%; }
.list-move { transition: transform 0.3s; }

.detail { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; margin: 0; }
.detail dt { font-size: 0.72rem; color: var(--muted); }
.detail dd { margin: 2px 0 0; font-size: 0.9rem; }
.detail .wide { grid-column: 1 / -1; }
.confirm { margin: 0; line-height: 1.7; }
.del-err { margin: 10px 0 0; font-size: 0.85rem; color: var(--coral); }

@keyframes flash {
  0%, 60% { border-color: var(--c); box-shadow: 0 0 34px var(--c); }
}
@media (max-width: 520px) { .detail { grid-template-columns: 1fr; } }
</style>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ApiError } from '@/api'
import AnimatedNumber from '@/components/AnimatedNumber.vue'
import BarChart from '@/components/BarChart.vue'
import LineChart from '@/components/LineChart.vue'
import NeonCard from '@/components/NeonCard.vue'
import RingGauge from '@/components/RingGauge.vue'
import StatCard from '@/components/StatCard.vue'
import { useChargingStore } from '@/stores/charging'
import { fmtDateTime } from '@/utils/format'

const store = useChargingStore()
const s = computed(() => store.summary)
const demoBusy = ref(false)
const demoError = ref('')

async function loadDemo() {
  demoBusy.value = true
  demoError.value = ''
  try {
    await store.loadDemo()
  } catch (e) {
    demoError.value = e instanceof ApiError ? e.message : '載入失敗，請稍後再試'
  } finally {
    demoBusy.value = false
  }
}
const months = computed(() => store.monthly6)
const labels = computed(() => months.value.map((m) => m.label))
const distanceData = computed(() => months.value.map((m) => ({ label: m.label, value: Math.round(m.distanceKm) })))
const costData = computed(() => months.value.map((m) => ({ label: m.label, value: Math.round(m.costNtd) })))
const efficiencySeries = computed(() => [
  { name: '能耗', color: '#00e599', values: months.value.map((m) => (m.efficiency == null ? null : Math.round(m.efficiency * 100) / 100)) },
])
</script>

<template>
  <div>
    <div class="page-title">
      <div>
        <h1>DASHBOARD</h1>
        <p>車輛整體使用狀況</p>
      </div>
    </div>

    <div v-if="s.recordCount === 0" class="empty-state neon">
      <h3>還沒有充電紀錄</h3>
      <p>新增第一筆紀錄，或先載入範例資料看看效果。</p>
      <div class="cta">
        <RouterLink to="/add" class="btn primary">＋ 新增充電紀錄</RouterLink>
        <button class="btn" type="button" :disabled="demoBusy" @click="loadDemo">{{ demoBusy ? '載入中…' : '載入範例資料' }}</button>
      </div>
      <p v-if="demoError" class="demo-err" role="alert">{{ demoError }}</p>
    </div>

    <template v-else>
      <NeonCard class="hero">
        <div class="hero-in">
          <div class="hero-main">
            <h2 class="car">{{ s.vehicleName }}</h2>
            <p class="odo-label">目前總里程</p>
            <p class="odo">
              <AnimatedNumber :value="s.currentOdometerKm" :duration="1400" /><small>km</small>
            </p>
            <p v-if="s.latestChargedAt" class="last">最近充電 {{ fmtDateTime(s.latestChargedAt) }}　共 {{ s.recordCount }} 筆紀錄</p>
          </div>
          <RingGauge :value="s.latestSocPercent" label="最新 SOC" :size="150" />
        </div>
      </NeonCard>

      <div class="stats grid">
        <StatCard label="累積充電量" tag="ENERGY" :value="s.totalEnergyKwh" :decimals="1" unit="kWh" accent="emerald" />
        <StatCard label="累積充電費用" tag="COST" :value="s.totalCostNtd" prefix="NT$" accent="violet" />
        <StatCard label="平均能耗" tag="EFF" :value="s.avgEfficiency" :decimals="2" unit="kWh/100km" accent="cyan" />
        <StatCard label="平均每公里成本" tag="NT$/KM" :value="s.costPerKm" :decimals="2" prefix="NT$" unit="/km" accent="emerald" />
        <StatCard label="本月行駛里程" tag="MONTH" :value="s.monthDistanceKm" unit="km" accent="cyan" />
        <StatCard label="本月充電費用" tag="MONTH" :value="s.monthCostNtd" prefix="NT$" accent="violet" />
      </div>

      <div class="charts grid">
        <NeonCard title="每月行駛里程" subtitle="km · 近 6 個月">
          <BarChart :data="distanceData" unit="km" color="#00f0ff" />
        </NeonCard>
        <NeonCard title="每月能耗趨勢" subtitle="kWh/100km · 近 6 個月">
          <LineChart :labels="labels" :series="efficiencySeries" unit="kWh/100km" :decimals="2" :zero-based="false" />
        </NeonCard>
        <NeonCard title="每月充電費用" subtitle="NT$ · 近 6 個月">
          <BarChart :data="costData" unit="NT$" prefix="NT$" color="#9b6dff" color-end="#00f0ff" />
        </NeonCard>
      </div>
    </template>
  </div>
</template>

<style scoped>
.hero { margin-bottom: 14px; }
.hero-in { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.car { margin: 0 0 14px; font-family: var(--font-display); font-size: clamp(1.1rem, 3vw, 1.5rem); letter-spacing: 0.06em; }
.odo-label { margin: 0; color: var(--muted); font-size: 0.8rem; }
.odo { margin: 0; font-family: var(--font-display); font-weight: 900; font-size: clamp(2.2rem, 8vw, 3.8rem); line-height: 1.15; color: var(--cyan); text-shadow: 0 0 24px rgba(0, 240, 255, 0.42); }
.odo small { margin-left: 10px; font-size: 1rem; color: var(--muted); text-shadow: none; }
.last { margin: 8px 0 0; font-size: 0.78rem; color: var(--muted); }
.stats { grid-template-columns: 1fr; margin-bottom: 14px; }
@media (min-width: 520px) { .stats { grid-template-columns: repeat(2, 1fr); } }
@media (min-width: 820px) { .stats { grid-template-columns: repeat(3, 1fr); } }
.charts { grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); }
.empty-state.neon { border: 1px dashed rgba(0, 240, 255, 0.4); border-radius: 14px; background: rgba(8, 14, 30, 0.6); }
.demo-err { margin: 12px 0 0; font-size: 0.85rem; color: var(--coral); }
.cta { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; margin-top: 16px; }
</style>

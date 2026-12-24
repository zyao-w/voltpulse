<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import BarChart from '@/components/BarChart.vue'
import DonutChart from '@/components/DonutChart.vue'
import LineChart from '@/components/LineChart.vue'
import NeonCard from '@/components/NeonCard.vue'
import StatCard from '@/components/StatCard.vue'
import { useChargingStore } from '@/stores/charging'
import { fmtDateShort } from '@/utils/format'

const store = useChargingStore()
const a = computed(() => store.analytics)
const months = computed(() => store.monthly12)
const labels = computed(() => months.value.map((m) => m.label))
const types = computed(() => store.chargeTypeStats)

const distanceSeries = computed(() => [
  { name: '行駛里程', color: '#00f0ff', values: months.value.map((m) => Math.round(m.distanceKm)) },
])
const efficiencySeries = computed(() => [
  { name: '能耗', color: '#00e599', values: months.value.map((m) => (m.efficiency == null ? null : Math.round(m.efficiency * 100) / 100)) },
])
const costData = computed(() => months.value.map((m) => ({ label: m.label, value: Math.round(m.costNtd) })))
const typeSlices = computed(() => types.value.filter((t) => t.count > 0).map((t) => ({ label: t.label, value: t.count, color: t.color })))
const typeCostData = computed(() =>
  types.value.filter((t) => t.avgCostPerKwh != null).map((t) => ({ label: t.label, value: Math.round((t.avgCostPerKwh ?? 0) * 100) / 100, color: t.color })),
)
const hasRecords = computed(() => store.records.length > 0)
</script>

<template>
  <div>
    <div class="page-title">
      <div>
        <h1>ANALYTICS</h1>
        <p>累積統計與趨勢分析</p>
      </div>
    </div>

    <div v-if="!hasRecords" class="empty-state">
      <h3>尚無資料可分析</h3>
      <RouterLink to="/add" class="btn primary">＋ 新增充電紀錄</RouterLink>
    </div>

    <template v-else>
      <div class="stats grid">
        <StatCard label="累積行駛里程" tag="DIST" :value="a.totalDistanceKm" unit="km" accent="cyan" />
        <StatCard label="累積充電量" tag="ENERGY" :value="a.totalEnergyKwh" :decimals="1" unit="kWh" accent="emerald" />
        <StatCard label="平均電價" tag="NT$/KWH" :value="a.avgCostPerKwh" :decimals="2" prefix="NT$" unit="/kWh" accent="violet" />
        <StatCard label="平均每公里成本" tag="NT$/KM" :value="a.costPerKm" :decimals="2" prefix="NT$" unit="/km" accent="emerald" />
        <StatCard label="單次最高能耗" tag="MAX" :value="a.maxEfficiency?.value ?? null" :decimals="2" unit="kWh/100km" accent="coral" />
        <StatCard label="單次最低能耗" tag="MIN" :value="a.minEfficiency?.value ?? null" :decimals="2" unit="kWh/100km" accent="emerald" />
      </div>
      <p v-if="a.maxEfficiency && a.minEfficiency" class="note">
        最高 {{ fmtDateShort(a.maxEfficiency.chargedAt) }}　·　最低 {{ fmtDateShort(a.minEfficiency.chargedAt) }}
      </p>

      <div class="charts grid">
        <NeonCard title="月度里程趨勢" subtitle="km · 近 12 個月">
          <LineChart :labels="labels" :series="distanceSeries" unit="km" />
        </NeonCard>
        <NeonCard title="月度能耗趨勢" subtitle="kWh/100km · 近 12 個月">
          <LineChart :labels="labels" :series="efficiencySeries" unit="kWh/100km" :decimals="2" :zero-based="false" />
        </NeonCard>
        <NeonCard title="月度充電費用" subtitle="NT$ · 近 12 個月">
          <BarChart :data="costData" unit="NT$" prefix="NT$" color="#9b6dff" color-end="#00f0ff" />
        </NeonCard>
        <NeonCard title="充電類型比例" subtitle="依充電次數">
          <DonutChart :slices="typeSlices" center-label="總次數" unit="次" />
        </NeonCard>
        <NeonCard title="超充成本比較" subtitle="各類型平均電價 NT$/kWh">
          <BarChart :data="typeCostData" unit="NT$/kWh" prefix="NT$" :decimals="2" />
        </NeonCard>
      </div>
    </template>
  </div>
</template>

<style scoped>
.stats { grid-template-columns: 1fr; margin-bottom: 8px; }
@media (min-width: 520px) { .stats { grid-template-columns: repeat(2, 1fr); } }
@media (min-width: 820px) { .stats { grid-template-columns: repeat(3, 1fr); } }
.note { margin: 0 0 14px; font-size: 0.75rem; color: var(--muted); }
.charts { grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); }
</style>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import BarChart from '@/components/BarChart.vue'
import DonutChart from '@/components/DonutChart.vue'
import LineChart from '@/components/LineChart.vue'
import NeonCard from '@/components/NeonCard.vue'
import SegmentedTabs from '@/components/SegmentedTabs.vue'
import StatCard from '@/components/StatCard.vue'
import { currentLocale, t } from '@/i18n'
import { useChargingStore } from '@/stores/charging'
import type { AnalyticsPeriod } from '@/types'
import { buildAnalytics, buildChargeTypeStats, buildPeriodMonthlyStats, filterByPeriod } from '@/utils/calc'
import { fmtDate } from '@/utils/format'

const store = useChargingStore()

const period = ref<AnalyticsPeriod>('thisYear')
const periodOptions = computed(() => [
  { value: 'thisYear' as const, label: t('analytics.periodThisYear') },
  { value: 'lastYear' as const, label: t('analytics.periodLastYear') },
  { value: 'all' as const, label: t('analytics.periodAll') },
])

/** 目前期間內的紀錄與所有衍生統計 */
const records = computed(() => filterByPeriod(store.enriched, period.value))
const a = computed(() => buildAnalytics(records.value))
const months = computed(() => buildPeriodMonthlyStats(store.enriched, period.value, new Date(), currentLocale()))
const labels = computed(() => months.value.map((m) => m.label))
const types = computed(() => buildChargeTypeStats(records.value))

const distanceSeries = computed(() => [
  { name: t('charts.distance'), color: '#00f0ff', values: months.value.map((m) => Math.round(m.distanceKm)) },
])
const efficiencySeries = computed(() => [
  { name: t('charts.efficiency'), color: '#00e599', values: months.value.map((m) => (m.efficiency == null ? null : Math.round(m.efficiency * 100) / 100)) },
])
const costData = computed(() => months.value.map((m) => ({ label: m.label, value: Math.round(m.costNtd) })))
const typeSlices = computed(() => types.value.filter((x) => x.count > 0).map((x) => ({ label: x.label, value: x.count, color: x.color })))
const typeCostData = computed(() =>
  types.value.filter((x) => x.avgCostPerKwh != null).map((x) => ({ label: x.label, value: Math.round((x.avgCostPerKwh ?? 0) * 100) / 100, color: x.color })),
)
const hasRecords = computed(() => store.records.length > 0)
</script>

<template>
  <div>
    <div class="page-title">
      <div>
        <h1>ANALYTICS</h1>
        <p>{{ t('analytics.subtitle') }}</p>
      </div>
      <SegmentedTabs v-if="hasRecords" v-model="period" :options="periodOptions" :label="t('analytics.periodAria')" />
    </div>

    <div v-if="!hasRecords" class="empty-state">
      <h3>{{ t('analytics.emptyTitle') }}</h3>
      <RouterLink to="/add" class="btn primary">{{ t('common.addRecord') }}</RouterLink>
    </div>

    <div v-else-if="records.length === 0" class="empty-state">
      <h3>{{ t('analytics.periodEmpty') }}</h3>
    </div>

    <template v-else>
      <div class="stats grid">
        <StatCard :label="t('analytics.totalDistance')" tag="DIST" :value="a.totalDistanceKm" unit="km" accent="cyan" />
        <StatCard :label="t('analytics.totalEnergy')" tag="ENERGY" :value="a.totalEnergyKwh" :decimals="1" unit="kWh" accent="emerald" />
        <StatCard :label="t('analytics.avgPrice')" tag="NT$/KWH" :value="a.avgCostPerKwh" :decimals="2" prefix="NT$" unit="/kWh" accent="violet" />
        <StatCard :label="t('analytics.costPerKm')" tag="NT$/KM" :value="a.costPerKm" :decimals="2" prefix="NT$" unit="/km" accent="emerald" />
        <StatCard :label="t('analytics.maxEfficiency')" tag="MAX" :value="a.maxEfficiency?.value ?? null" :decimals="2" unit="kWh/100km" accent="coral" />
        <StatCard :label="t('analytics.minEfficiency')" tag="MIN" :value="a.minEfficiency?.value ?? null" :decimals="2" unit="kWh/100km" accent="emerald" />
      </div>
      <p v-if="a.maxEfficiency && a.minEfficiency" class="note">
        {{ t('analytics.extremes', { max: fmtDate(a.maxEfficiency.chargedAt), min: fmtDate(a.minEfficiency.chargedAt) }) }}
      </p>

      <div class="charts grid">
        <NeonCard :title="t('analytics.trendDistance')" :subtitle="t('analytics.trendDistanceSub')">
          <LineChart :labels="labels" :series="distanceSeries" unit="km" />
        </NeonCard>
        <NeonCard :title="t('analytics.trendEfficiency')" :subtitle="t('analytics.trendEfficiencySub')">
          <LineChart :labels="labels" :series="efficiencySeries" unit="kWh/100km" :decimals="2" :zero-based="false" />
        </NeonCard>
        <NeonCard :title="t('analytics.monthlyCost')" :subtitle="t('analytics.monthlyCostSub')">
          <BarChart :data="costData" unit="NT$" prefix="NT$" color="#9b6dff" color-end="#00f0ff" />
        </NeonCard>
        <NeonCard :title="t('analytics.typeShare')" :subtitle="t('analytics.typeShareSub')">
          <DonutChart :slices="typeSlices" :center-label="t('analytics.centerLabel')" :unit="t('charts.countUnit')" />
        </NeonCard>
        <NeonCard :title="t('analytics.priceCompare')" :subtitle="t('analytics.priceCompareSub')">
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

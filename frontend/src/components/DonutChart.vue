<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { DonutSlice } from '@/types'
import { uid } from '@/utils/chart'
import { fmtNum } from '@/utils/format'

const props = withDefaults(
  defineProps<{ slices: DonutSlice[]; centerLabel?: string; centerValue?: string; unit?: string; decimals?: number }>(),
  { unit: '', decimals: 0 },
)

const id = uid('donut')
const R = 70
const C = 2 * Math.PI * R
const GAP = 5
const ready = ref(false)
const hover = ref<number | null>(null)
onMounted(() => requestAnimationFrame(() => (ready.value = true)))

const total = computed(() => props.slices.reduce((a, s) => a + s.value, 0))
const arcs = computed(() => {
  let acc = 0
  return props.slices.map((s) => {
    const frac = total.value > 0 ? s.value / total.value : 0
    const len = Math.max(0, frac * C - (frac < 1 ? GAP : 0))
    const start = acc * C
    acc += frac
    return { ...s, frac, len, start }
  })
})
</script>

<template>
  <div class="donut">
    <svg viewBox="0 0 200 200" role="img" @pointerleave="hover = null">
      <defs>
        <filter :id="`${id}-glow`" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <circle cx="100" cy="100" :r="R" fill="none" stroke="rgba(148,163,184,0.1)" stroke-width="20" />
      <g transform="rotate(-90 100 100)" :filter="`url(#${id}-glow)`">
        <circle
          v-for="(a, i) in arcs"
          :key="a.label"
          cx="100"
          cy="100"
          :r="R"
          fill="none"
          :stroke="a.color"
          :stroke-width="hover === i ? 26 : 20"
          :stroke-dasharray="`${ready ? a.len : 0} ${C}`"
          :stroke-dashoffset="-a.start"
          class="slice"
          :style="{ transitionDelay: ready ? `${i * 120}ms` : '0ms' }"
          @pointerenter="hover = i"
        />
      </g>
      <text x="100" y="96" text-anchor="middle" class="c-val">{{ hover != null && arcs[hover] ? `${fmtNum(arcs[hover]!.frac * 100, 0)}%` : (centerValue ?? fmtNum(total, decimals)) }}</text>
      <text x="100" y="116" text-anchor="middle" class="c-lbl">{{ hover != null && arcs[hover] ? arcs[hover]!.label : (centerLabel ?? '') }}</text>
    </svg>
    <ul class="legend">
      <li v-for="(a, i) in arcs" :key="a.label" :class="{ on: hover === i }" @pointerenter="hover = i" @pointerleave="hover = null">
        <i :style="{ background: a.color, boxShadow: `0 0 8px ${a.color}` }" />
        <span class="name">{{ a.label }}</span>
        <span class="v">{{ fmtNum(a.value, decimals) }}{{ unit ? ' ' + unit : '' }}</span>
        <span class="p">{{ fmtNum(a.frac * 100, 0) }}%</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.donut { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; justify-content: center; }
svg { width: min(200px, 100%); flex: none; }
.slice { transition: stroke-dasharray 1.1s cubic-bezier(0.2, 0.8, 0.2, 1), stroke-width 0.2s; cursor: pointer; }
.c-val { fill: var(--text); font-family: var(--font-display); font-weight: 700; font-size: 22px; }
.c-lbl { fill: var(--muted); font-size: 11px; }
.legend { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; min-width: 150px; flex: 1; }
.legend li { display: grid; grid-template-columns: 12px 1fr auto auto; align-items: center; gap: 8px; font-size: 0.82rem; padding: 4px 8px; border-radius: 8px; transition: background 0.2s; }
.legend li.on { background: rgba(255, 255, 255, 0.06); }
.legend i { width: 10px; height: 10px; border-radius: 50%; }
.legend .v { color: var(--muted); font-size: 0.75rem; }
.legend .p { color: var(--text); font-weight: 600; min-width: 36px; text-align: right; }
</style>

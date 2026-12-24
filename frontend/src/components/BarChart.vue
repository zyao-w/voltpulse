<script setup lang="ts">
import { computed, ref } from 'vue'
import type { BarDatum } from '@/types'
import { niceScale, scaleTicks, textWidth, uid } from '@/utils/chart'
import { t } from '@/i18n'
import { fmtNum } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    data: BarDatum[]
    unit?: string
    prefix?: string
    decimals?: number
    color?: string
    /** 設定後，長條由 color（上）漸層到 colorEnd（下） */
    colorEnd?: string
  }>(),
  { unit: '', prefix: '', decimals: 0, color: '#00f0ff', colorEnd: undefined },
)

const W = 640
const H = 260
const PAD = { l: 52, r: 18, t: 22, b: 32 }
const id = uid('bar')
const hover = ref<number | null>(null)
const plotW = W - PAD.l - PAD.r
const plotH = H - PAD.t - PAD.b
const baseY = PAD.t + plotH

/** 月份太多時，每隔幾個才顯示標籤，避免擠在一起 */
const labelStep = computed(() => Math.max(1, Math.ceil(props.data.length / 12)))
const hasData = computed(() => props.data.some((d) => d.value > 0))
const scale = computed(() => niceScale(0, Math.max(0, ...props.data.map((d) => d.value))))
const ticks = computed(() => scaleTicks(scale.value))
const slot = computed(() => plotW / Math.max(props.data.length, 1))
const barW = computed(() => Math.min(46, slot.value * 0.56))
const yAt = (v: number) => baseY - (v / (scale.value.max || 1)) * plotH
const colorOf = (d: BarDatum) => d.color ?? props.color
const colors = computed(() => [...new Set(props.data.map(colorOf))])
const gradId = (c: string) => `${id}-g-${colors.value.indexOf(c)}`
const fmt = (v: number) => `${props.prefix}${fmtNum(v, props.decimals)}`
const tickText = (v: number) => fmtNum(v, scale.value.step < 1 ? 1 : 0)

const tip = computed(() => {
  const i = hover.value
  const d = i == null ? null : props.data[i]
  if (i == null || !d) return null
  const text = `${fmt(d.value)}${props.unit ? ' ' + props.unit : ''}`
  const w = Math.max(textWidth(d.label, 12), textWidth(text, 12)) + 28
  const cx = PAD.l + slot.value * (i + 0.5)
  return { x: Math.min(Math.max(cx - w / 2, PAD.l), W - PAD.r - w), y: Math.max(yAt(d.value) - 52, 0), w, label: d.label, text }
})
</script>

<template>
  <div class="chart">
    <svg :viewBox="`0 0 ${W} ${H}`" role="img" @pointerleave="hover = null">
      <defs>
        <filter :id="`${id}-glow`" x="-30%" y="-10%" width="160%" height="130%">
          <feGaussianBlur stdDeviation="2" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <linearGradient v-for="c in colors" :id="gradId(c)" :key="c" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="c" stop-opacity="0.95" />
          <stop v-if="colorEnd && c === color" offset="100%" :stop-color="colorEnd" stop-opacity="0.45" />
          <stop v-else offset="100%" :stop-color="c" stop-opacity="0.25" />
        </linearGradient>
      </defs>

      <g class="axis">
        <g v-for="t in ticks" :key="t">
          <line :x1="PAD.l" :x2="W - PAD.r" :y1="yAt(t)" :y2="yAt(t)" />
          <text :x="PAD.l - 8" :y="yAt(t) + 4" text-anchor="end">{{ tickText(t) }}</text>
        </g>
        <template v-for="(d, i) in data" :key="i">
          <text v-if="i % labelStep === 0" :x="PAD.l + slot * (i + 0.5)" :y="H - 10" text-anchor="middle">{{ d.label }}</text>
        </template>
      </g>

      <g v-if="hasData">
        <g v-for="(d, i) in data" :key="i" :class="{ dim: hover != null && hover !== i }" class="bar-g">
          <rect
            v-if="d.value > 0"
            :x="PAD.l + slot * (i + 0.5) - barW / 2"
            :y="yAt(d.value)"
            :width="barW"
            :height="baseY - yAt(d.value)"
            rx="4"
            :fill="`url(#${gradId(colorOf(d))})`"
            :stroke="colorOf(d)"
            stroke-opacity="0.6"
            stroke-width="1"
            :filter="`url(#${id}-glow)`"
            class="bar"
            :style="{ animationDelay: `${i * 70}ms` }"
          />
          <text
            v-if="data.length <= 8 && d.value > 0 && hover == null"
            :x="PAD.l + slot * (i + 0.5)"
            :y="yAt(d.value) - 7"
            text-anchor="middle"
            class="val"
            :fill="colorOf(d)"
          >{{ fmt(d.value) }}</text>
        </g>
      </g>
      <text v-else :x="W / 2" :y="H / 2" text-anchor="middle" class="empty">{{ t('charts.noData') }}</text>

      <g v-if="tip" :transform="`translate(${tip.x},${tip.y})`" class="tip">
        <rect :width="tip.w" height="42" rx="8" />
        <text x="12" y="17" class="tip-title">{{ tip.label }}</text>
        <text x="12" y="34">{{ tip.text }}</text>
      </g>

      <rect
        v-for="(_, i) in data"
        :key="`hit-${i}`"
        :x="PAD.l + slot * i"
        :y="PAD.t"
        :width="slot"
        :height="plotH"
        fill="transparent"
        @pointerenter="hover = i"
        @pointerdown="hover = i"
      />
    </svg>
  </div>
</template>

<style scoped>
.chart svg { display: block; width: 100%; height: auto; touch-action: pan-y; }
.axis line { stroke: rgba(148, 163, 184, 0.09); stroke-dasharray: 3 3; }
.axis text { fill: var(--faint); font-size: 11px; }
.bar { transform-box: fill-box; transform-origin: center bottom; animation: grow 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
.bar-g { transition: opacity 0.2s; }
.bar-g.dim { opacity: 0.35; }
.val { font-size: 10.5px; font-weight: 600; }
.tip rect { fill: rgba(11, 18, 32, 0.96); stroke: rgba(0, 240, 255, 0.35); }
.tip text { font-size: 12px; fill: var(--cyan); }
.tip-title { fill: var(--text) !important; font-weight: 600; }
.empty { fill: var(--muted); font-size: 14px; }
@keyframes grow { from { transform: scaleY(0); opacity: 0; } }
</style>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { LineSeries } from '@/types'
import { niceScale, scaleTicks, smoothPath, textWidth, uid, type Point } from '@/utils/chart'
import { t } from '@/i18n'
import { fmtNum } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    labels: string[]
    series: LineSeries[]
    unit?: string
    decimals?: number
    /** Y 軸是否從 0 開始（能耗這類窄幅數據建議 false） */
    zeroBased?: boolean
  }>(),
  { unit: '', decimals: 0, zeroBased: true },
)

const W = 640
const H = 260
const PAD = { l: 52, r: 18, t: 18, b: 32 }
const id = uid('line')
const hover = ref<number | null>(null)

const plotW = W - PAD.l - PAD.r
const plotH = H - PAD.t - PAD.b

const scale = computed(() => {
  const vals = props.series.flatMap((s) => s.values).filter((v): v is number => v != null)
  if (vals.length === 0) return niceScale(0, 1)
  const lo = props.zeroBased ? 0 : Math.min(...vals)
  const hi = Math.max(...vals)
  const pad = props.zeroBased ? 0 : (hi - lo || 1) * 0.15
  return niceScale(props.zeroBased ? 0 : lo - pad, hi + pad)
})
const ticks = computed(() => scaleTicks(scale.value))
/** 月份太多時，每隔幾個才顯示標籤，避免擠在一起 */
const labelStep = computed(() => Math.max(1, Math.ceil(props.labels.length / 12)))
const hasData = computed(() => props.series.some((s) => s.values.some((v) => v != null)))

const xAt = (i: number) =>
  props.labels.length <= 1 ? PAD.l + plotW / 2 : PAD.l + (i * plotW) / (props.labels.length - 1)
const yAt = (v: number) =>
  PAD.t + plotH - ((v - scale.value.min) / (scale.value.max - scale.value.min || 1)) * plotH
const baseY = PAD.t + plotH

interface Run { points: Point[]; line: string; area: string }
/** 把序列依 null 切成連續區段，每段各自畫線 */
const runs = computed(() =>
  props.series.map((s) => {
    const out: Run[] = []
    let cur: Point[] = []
    const flush = () => {
      if (cur.length) {
        const line = smoothPath(cur)
        const first = cur[0]!
        const last = cur[cur.length - 1]!
        out.push({ points: cur, line, area: `${line} L${last.x},${baseY} L${first.x},${baseY} Z` })
      }
      cur = []
    }
    s.values.forEach((v, i) => (v == null ? flush() : cur.push({ x: xAt(i), y: yAt(v) })))
    flush()
    return out
  }),
)

const tickText = (v: number) => fmtNum(v, scale.value.step < 1 ? 1 : 0)

const tip = computed(() => {
  const i = hover.value
  if (i == null) return null
  const rows = props.series
    .map((s) => ({ color: s.color, v: s.values[i] ?? null, name: s.name }))
    .filter((r) => r.v != null)
  if (!rows.length) return null
  const lines = rows.map((r) => `${r.name} ${fmtNum(r.v, props.decimals)}${props.unit ? ' ' + props.unit : ''}`)
  const title = props.labels[i] ?? ''
  const w = Math.max(...[title, ...lines].map((t) => textWidth(t, 12))) + 28
  const h = 24 + lines.length * 18
  const x = Math.min(Math.max(xAt(i) - w / 2, PAD.l), W - PAD.r - w)
  return { x, y: PAD.t - 6, w, h, title, rows: rows.map((r, k) => ({ ...r, text: lines[k]! })) }
})
</script>

<template>
  <div class="chart">
    <svg :viewBox="`0 0 ${W} ${H}`" role="img" @pointerleave="hover = null">
      <defs>
        <filter :id="`${id}-glow`" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.4" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <linearGradient v-for="(s, k) in series" :id="`${id}-area-${k}`" :key="k" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="s.color" stop-opacity="0.45" />
          <stop offset="100%" :stop-color="s.color" stop-opacity="0" />
        </linearGradient>
      </defs>

      <g class="axis">
        <g v-for="t in ticks" :key="t">
          <line :x1="PAD.l" :x2="W - PAD.r" :y1="yAt(t)" :y2="yAt(t)" />
          <text :x="PAD.l - 8" :y="yAt(t) + 4" text-anchor="end">{{ tickText(t) }}</text>
        </g>
        <template v-for="(l, i) in labels" :key="i">
          <text v-if="i % labelStep === 0" :x="xAt(i)" :y="H - 10" text-anchor="middle">{{ l }}</text>
        </template>
      </g>

      <g v-if="hasData">
        <g v-for="(s, k) in series" :key="s.name">
          <g v-for="(r, j) in runs[k]" :key="j">
            <path :d="r.area" :fill="`url(#${id}-area-${k})`" class="area" />
            <path
              v-if="r.points.length > 1"
              :d="r.line"
              fill="none"
              :stroke="s.color"
              stroke-width="2.6"
              stroke-linecap="round"
              pathLength="1"
              class="stroke"
              :filter="`url(#${id}-glow)`"
            />
            <circle
              v-for="(p, n) in r.points"
              :key="n"
              :cx="p.x"
              :cy="p.y"
              r="3.6"
              :fill="'#050912'"
              :stroke="s.color"
              stroke-width="2"
              class="dot"
            />
          </g>
        </g>
      </g>
      <text v-else :x="W / 2" :y="H / 2" text-anchor="middle" class="empty">{{ t('charts.noData') }}</text>

      <g v-if="hover != null && tip">
        <line :x1="xAt(hover)" :x2="xAt(hover)" :y1="PAD.t" :y2="baseY" class="guide" />
        <template v-for="s in series" :key="s.name">
          <circle
            v-if="s.values[hover] != null"
            :cx="xAt(hover)"
            :cy="yAt(s.values[hover]!)"
            r="6"
            :fill="s.color"
            :filter="`url(#${id}-glow)`"
          />
        </template>
        <g :transform="`translate(${tip.x},${tip.y})`" class="tip">
          <rect :width="tip.w" :height="tip.h" rx="8" />
          <text x="12" y="17" class="tip-title">{{ tip.title }}</text>
          <text v-for="(r, k) in tip.rows" :key="k" x="12" :y="36 + k * 18" :fill="r.color">{{ r.text }}</text>
        </g>
      </g>

      <rect
        v-for="(_, i) in labels"
        :key="`hit-${i}`"
        :x="xAt(i) - plotW / Math.max(labels.length - 1, 1) / 2"
        :y="PAD.t"
        :width="plotW / Math.max(labels.length - 1, 1)"
        :height="plotH"
        fill="transparent"
        @pointerenter="hover = i"
        @pointerdown="hover = i"
      />
    </svg>
    <div v-if="series.length > 1" class="legend">
      <span v-for="s in series" :key="s.name"><i :style="{ background: s.color, boxShadow: `0 0 8px ${s.color}` }" />{{ s.name }}</span>
    </div>
  </div>
</template>

<style scoped>
.chart svg { display: block; width: 100%; height: auto; touch-action: pan-y; }
.axis line { stroke: rgba(148, 163, 184, 0.09); stroke-dasharray: 3 3; }
.axis text { fill: var(--faint); font-size: 11px; }
.stroke { stroke-dasharray: 1; stroke-dashoffset: 1; animation: draw 1.4s 0.1s ease-out forwards; }
.area { opacity: 0; animation: fadein 1s 0.5s ease-out forwards; }
.dot { opacity: 0; animation: fadein 0.4s 1s ease-out forwards; }
.guide { stroke: rgba(255, 255, 255, 0.25); stroke-dasharray: 4 4; }
.tip rect { fill: rgba(11, 18, 32, 0.96); stroke: rgba(0, 240, 255, 0.35); }
.tip text { font-size: 12px; }
.tip-title { fill: var(--text); font-weight: 600; }
.empty { fill: var(--muted); font-size: 14px; }
.legend { display: flex; gap: 16px; justify-content: center; margin-top: 6px; font-size: 0.75rem; color: var(--muted); }
.legend i { display: inline-block; width: 10px; height: 10px; margin-right: 6px; border-radius: 50%; }
@keyframes draw { to { stroke-dashoffset: 0; } }
@keyframes fadein { to { opacity: 1; } }
</style>

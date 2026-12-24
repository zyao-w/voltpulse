<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { t } from '@/i18n'
import { uid } from '@/utils/chart'

const props = defineProps<{ value: number; label?: string; size?: number }>()

const id = uid('ring')
const R = 52
const C = 2 * Math.PI * R
const ready = ref(false)
onMounted(() => requestAnimationFrame(() => (ready.value = true)))

const pct = computed(() => Math.min(100, Math.max(0, props.value)))
const offset = computed(() => (ready.value ? C * (1 - pct.value / 100) : C))
const color = computed(() => (pct.value >= 60 ? '#00e599' : pct.value >= 30 ? '#00f0ff' : '#ff4d6d'))
</script>

<template>
  <div class="ring" :style="{ width: `${size ?? 150}px` }">
    <svg viewBox="0 0 130 130" role="img" :aria-label="`${label ?? t('dashboard.latestSoc')} ${pct}%`">
      <defs>
        <filter :id="`${id}-glow`" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <circle cx="65" cy="65" :r="R" fill="none" stroke="rgba(148,163,184,0.14)" stroke-width="10" />
      <circle
        cx="65"
        cy="65"
        :r="R"
        fill="none"
        :stroke="color"
        stroke-width="10"
        stroke-linecap="round"
        :stroke-dasharray="C"
        :stroke-dashoffset="offset"
        transform="rotate(-90 65 65)"
        :filter="`url(#${id}-glow)`"
        class="arc"
      />
      <circle cx="65" cy="65" r="40" fill="none" stroke="rgba(0,240,255,0.15)" stroke-dasharray="2 6" class="spin" />
      <text x="65" y="68" text-anchor="middle" class="val" :fill="color">{{ pct }}%</text>
      <text x="65" y="86" text-anchor="middle" class="lbl">{{ label ?? 'SOC' }}</text>
    </svg>
  </div>
</template>

<style scoped>
.ring svg { display: block; width: 100%; height: auto; }
.arc { transition: stroke-dashoffset 1.3s cubic-bezier(0.2, 0.8, 0.2, 1); }
.spin { transform-origin: 65px 65px; animation: spin 24s linear infinite; }
.val { font-family: var(--font-display); font-weight: 700; font-size: 22px; }
.lbl { fill: var(--muted); font-size: 8px; letter-spacing: 0.08em; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>

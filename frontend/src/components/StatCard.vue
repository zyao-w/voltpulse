<script setup lang="ts">
import type { AccentColor } from '@/types'
import AnimatedNumber from './AnimatedNumber.vue'

withDefaults(
  defineProps<{
    label: string
    value: number | null
    tag?: string
    unit?: string
    prefix?: string
    decimals?: number
    accent?: AccentColor
  }>(),
  { decimals: 0, prefix: '', unit: '', tag: '', accent: 'cyan' },
)
</script>

<template>
  <div class="stat" :class="`accent-${accent}`">
    <div class="stat-top">
      <span class="stat-label">{{ label }}</span>
      <span v-if="tag" class="stat-tag">{{ tag }}</span>
    </div>
    <div class="stat-value">
      <AnimatedNumber :value="value" :decimals="decimals" :prefix="prefix" />
      <small v-if="unit && value != null">{{ unit }}</small>
    </div>
  </div>
</template>

<style scoped>
.stat {
  --c: var(--cyan);
  padding: 14px 16px 16px;
  border-radius: 14px;
  background: linear-gradient(160deg, rgba(16, 25, 43, 0.88) 0%, rgba(9, 15, 27, 0.92) 100%);
  border: 1px solid var(--line);
  transition: transform 0.18s, border-color 0.18s, box-shadow 0.18s;
}
.stat:hover {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--c) 40%, transparent);
  box-shadow: 0 0 24px -12px color-mix(in srgb, var(--c) 55%, transparent);
}
.accent-cyan { --c: var(--cyan); }
.accent-emerald { --c: var(--emerald); }
.accent-violet { --c: var(--violet); }
.accent-amber { --c: var(--amber); }
.accent-coral { --c: var(--coral); }

.stat-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.stat-label { font-size: 0.78rem; color: var(--muted); }
.stat-tag { font-family: var(--font-display); font-size: 0.58rem; letter-spacing: 0.12em; color: var(--faint); }
.stat-value {
  margin-top: 8px;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: clamp(1.25rem, 2.4vw, 1.7rem);
  color: var(--c);
  text-shadow: 0 0 18px color-mix(in srgb, var(--c) 40%, transparent);
  white-space: nowrap;
}
.stat-value small { margin-left: 6px; font-size: 0.7rem; font-weight: 500; color: var(--faint); text-shadow: none; }
</style>

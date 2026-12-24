<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'

const props = defineProps<{ before: number; after: number }>()

const base = computed(() => Math.min(props.before, props.after))
const gained = computed(() => Math.max(0, props.after - props.before))
const ticks = [0, 25, 50, 80, 100]
</script>

<template>
  <div class="socbar" role="img" :aria-label="t('socBar.aria', { before, after, gained })">
    <div class="track">
      <div class="base" :style="{ width: `${base}%` }" />
      <div v-if="gained > 0" class="gain" :style="{ left: `${before}%`, width: `${gained}%` }">
        <div class="flow" />
      </div>
      <span class="limit" />
    </div>
    <div class="ticks">
      <span v-for="t in ticks" :key="t" :class="{ end: t === 100 }" :style="{ left: `${t}%` }">{{ t }}%</span>
    </div>
    <div class="legend">
      <span><i class="d-base" />{{ t('socBar.before', { value: before }) }}</span>
      <span><i class="d-gain" />{{ t('socBar.gained', { value: gained }) }}</span>
      <span><i class="d-limit" />{{ t('socBar.limit') }}</span>
    </div>
  </div>
</template>

<style scoped>
.socbar { display: grid; gap: 6px; padding-top: 4px; }
.track {
  position: relative;
  height: 24px;
  overflow: hidden;
  border-radius: 8px;
  border: 1px solid rgba(100, 116, 139, 0.55);
  background: #050a14;
}
.base { position: absolute; inset: 0 auto 0 0; background: rgba(6, 182, 212, 0.45); transition: width 0.3s; }
.gain {
  position: absolute;
  top: 0;
  bottom: 0;
  overflow: hidden;
  background: linear-gradient(to right, var(--cyan), var(--emerald));
  box-shadow: 0 0 18px rgba(0, 229, 153, 0.45);
  transition: left 0.3s, width 0.3s;
}
.flow {
  height: 100%;
  width: 50%;
  background: linear-gradient(to right, transparent, rgba(255, 255, 255, 0.4), transparent);
  animation: flow 2.2s linear infinite;
}
.limit { position: absolute; top: 0; bottom: 0; left: 80%; border-left: 1px dashed rgba(255, 255, 255, 0.5); }
.ticks { position: relative; height: 16px; font-family: var(--font-display); font-size: 0.62rem; color: var(--faint); }
.ticks span { position: absolute; transform: translateX(-50%); }
.ticks span:first-child { transform: none; }
.ticks span.end { transform: translateX(-100%); }
.legend { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 0.72rem; color: var(--muted); }
.legend i { display: inline-block; width: 10px; height: 10px; margin-right: 6px; border-radius: 3px; vertical-align: -1px; }
.d-base { background: rgba(6, 182, 212, 0.6); }
.d-gain { background: linear-gradient(to right, var(--cyan), var(--emerald)); }
.d-limit { width: 0 !important; height: 10px !important; border-left: 1px dashed rgba(255, 255, 255, 0.6); border-radius: 0 !important; margin-right: 8px !important; }
@keyframes flow { from { transform: translateX(-100%); } to { transform: translateX(200%); } }
@media (prefers-reduced-motion: reduce) { .flow { animation: none; } }
</style>

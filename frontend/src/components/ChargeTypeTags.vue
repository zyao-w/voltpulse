<script setup lang="ts">
import type { ChargeType } from '@/types'
import { CHARGE_TYPES } from '@/utils/constants'

defineProps<{ modelValue: ChargeType | null; label: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: ChargeType] }>()
</script>

<template>
  <div class="tags" role="radiogroup" :aria-label="label">
    <button
      v-for="t in CHARGE_TYPES"
      :key="t.value"
      type="button"
      role="radio"
      class="tag"
      :class="{ on: modelValue === t.value }"
      :aria-checked="modelValue === t.value"
      :style="{ '--c': t.color }"
      @click="emit('update:modelValue', t.value)"
    >
      <i />{{ t.label }}
    </button>
  </div>
</template>

<style scoped>
.tags { display: flex; flex-wrap: wrap; gap: 8px; }
.tag {
  --c: var(--cyan);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  font: inherit;
  font-size: 0.88rem;
  color: var(--muted);
  background: #060c18;
  border: 1px solid rgba(148, 163, 184, 0.22);
  border-radius: 99px;
  cursor: pointer;
  transition: color 0.18s, border-color 0.18s, background 0.18s, box-shadow 0.18s;
}
.tag i { width: 8px; height: 8px; border-radius: 50%; background: var(--c); opacity: 0.55; transition: opacity 0.18s, box-shadow 0.18s; }
.tag:hover { color: var(--text); border-color: color-mix(in srgb, var(--c) 55%, transparent); }
.tag:focus-visible { outline: 2px solid color-mix(in srgb, var(--c) 70%, transparent); outline-offset: 2px; }
.tag.on {
  color: var(--c);
  font-weight: 600;
  border-color: var(--c);
  background: color-mix(in srgb, var(--c) 12%, transparent);
  box-shadow: 0 0 16px -4px color-mix(in srgb, var(--c) 55%, transparent);
}
.tag.on i { opacity: 1; box-shadow: 0 0 8px var(--c); }
</style>

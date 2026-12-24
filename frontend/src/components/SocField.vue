<script setup lang="ts">
import { computed, useId } from 'vue'
import FormField from './FormField.vue'

const props = withDefaults(
  defineProps<{
    label: string
    modelValue: number
    required?: boolean
    error?: string
    hint?: string
    /** 滑桿色調：充電前用 cyan、充電後用 emerald */
    tone?: 'cyan' | 'emerald'
  }>(),
  { tone: 'cyan' },
)
const emit = defineEmits<{ 'update:modelValue': [value: number] }>()
const id = useId()

const color = computed(() => (props.tone === 'emerald' ? 'var(--emerald)' : 'var(--cyan)'))

function set(raw: string) {
  const n = Number(raw)
  if (raw !== '' && Number.isFinite(n)) emit('update:modelValue', Math.min(100, Math.max(0, Math.round(n))))
}
</script>

<template>
  <FormField :label="label" :for-id="id" :required="required" :error="error" :hint="hint">
    <template v-if="$slots.action" #action><slot name="action" /></template>
    <div class="soc" :style="{ '--pct': `${modelValue}%`, '--sc': color }">
      <input
        class="range"
        type="range"
        min="0"
        max="100"
        step="1"
        :value="modelValue"
        :aria-label="label"
        @input="set(($event.target as HTMLInputElement).value)"
      />
      <div class="soc-num">
        <input :id="id" type="number" min="0" max="100" step="1" :value="modelValue" @input="set(($event.target as HTMLInputElement).value)" />
        <span>%</span>
      </div>
    </div>
  </FormField>
</template>

<style scoped>
.soc { display: flex; align-items: center; gap: 14px; }
.range {
  flex: 1;
  -webkit-appearance: none;
  appearance: none;
  height: 8px;
  padding: 0;
  border: 0;
  border-radius: 99px;
  outline: none;
  background: linear-gradient(to right, var(--sc) var(--pct), rgba(148, 163, 184, 0.18) var(--pct));
}
.range::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #050912;
  border: 2.5px solid var(--sc);
  box-shadow: 0 0 14px color-mix(in srgb, var(--sc) 65%, transparent);
  cursor: pointer;
  transition: transform 0.14s, box-shadow 0.14s;
}
.range::-webkit-slider-thumb:hover {
  transform: scale(1.12);
  box-shadow: 0 0 20px color-mix(in srgb, var(--sc) 90%, transparent);
}
.range::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #050912;
  border: 2.5px solid var(--sc);
  box-shadow: 0 0 14px color-mix(in srgb, var(--sc) 65%, transparent);
  cursor: pointer;
}
.soc-num { position: relative; width: 88px; }
.soc-num input { padding-right: 28px; text-align: right; font-family: var(--font-display); font-weight: 700; color: var(--sc); border-color: color-mix(in srgb, var(--sc) 35%, transparent); }
.soc-num span {
  position: absolute;
  right: 11px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 0.78rem;
  color: var(--muted);
  pointer-events: none;
}
</style>

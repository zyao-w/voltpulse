<script setup lang="ts">
import { useId } from 'vue'
import FormField from './FormField.vue'

defineProps<{
  label: string
  modelValue: number | null
  required?: boolean
  unit?: string
  error?: string
  hint?: string
  step?: number | string
  min?: number
  max?: number
  placeholder?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>()
const id = useId()

function onInput(e: Event) {
  const raw = (e.target as HTMLInputElement).value
  const n = Number(raw)
  emit('update:modelValue', raw === '' || !Number.isFinite(n) ? null : n)
}
</script>

<template>
  <FormField :label="label" :for-id="id" :required="required" :error="error" :hint="hint">
    <template v-if="$slots.action" #action><slot name="action" /></template>
    <div class="input-wrap">
      <input
        :id="id"
        type="number"
        inputmode="decimal"
        :value="modelValue ?? ''"
        :step="step ?? 'any'"
        :min="min"
        :max="max"
        :placeholder="placeholder"
        @input="onInput"
      />
      <span v-if="unit" class="unit">{{ unit }}</span>
    </div>
  </FormField>
</template>

<style scoped>
.input-wrap { position: relative; }
.input-wrap input { padding-right: 56px; }
.unit {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 0.75rem;
  color: var(--muted);
  pointer-events: none;
}
</style>

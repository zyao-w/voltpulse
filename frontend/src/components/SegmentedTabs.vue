<script setup lang="ts" generic="T extends string">
defineProps<{ modelValue: T; options: ReadonlyArray<{ value: T; label: string }>; label: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: T] }>()
</script>

<template>
  <div class="tabs" role="tablist" :aria-label="label">
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      role="tab"
      :class="{ on: modelValue === o.value }"
      :aria-selected="modelValue === o.value"
      @click="emit('update:modelValue', o.value)"
    >{{ o.label }}</button>
  </div>
</template>

<style scoped>
.tabs { display: inline-flex; gap: 2px; padding: 3px; background: rgba(5, 10, 20, 0.7); border: 1px solid var(--line); border-radius: 12px; }
.tabs button {
  padding: 7px 18px;
  font: inherit;
  font-size: 0.86rem;
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: 9px;
  cursor: pointer;
  transition: color 0.2s, background 0.2s, box-shadow 0.2s;
}
.tabs button:hover { color: var(--text); }
.tabs button:focus-visible { outline: 2px solid rgba(0, 240, 255, 0.6); outline-offset: 1px; }
.tabs button.on { color: var(--cyan); background: rgba(0, 240, 255, 0.1); box-shadow: 0 0 14px -4px rgba(0, 240, 255, 0.5); }
</style>

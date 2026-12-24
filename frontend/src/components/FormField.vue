<script setup lang="ts">
import { t } from '@/i18n'

defineProps<{ label: string; forId?: string; required?: boolean; error?: string; hint?: string }>()
</script>

<template>
  <div class="field" :class="{ invalid: !!error }">
    <div class="field-head">
      <label :for="forId" class="field-label">
        {{ label }}<em v-if="required" :aria-label="t('common.required')">*</em>
      </label>
      <slot name="action" />
    </div>
    <slot />
    <p v-if="error" class="field-msg err" role="alert">{{ error }}</p>
    <p v-else-if="hint" class="field-msg">{{ hint }}</p>
  </div>
</template>

<style scoped>
.field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.field-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 22px; }
.field-label { font-size: 0.82rem; color: var(--muted); letter-spacing: 0.03em; }
.field-label em { margin-left: 3px; color: var(--cyan); font-style: normal; text-shadow: 0 0 6px var(--cyan); }
.field-msg { margin: 0; font-size: 0.72rem; color: var(--muted); }
.field-msg.err { color: var(--coral); text-shadow: 0 0 8px rgba(255, 77, 109, 0.5); }
.invalid :deep(input), .invalid :deep(select), .invalid :deep(textarea) {
  border-color: var(--coral);
  box-shadow: 0 0 10px rgba(255, 77, 109, 0.35);
}
</style>

<script setup lang="ts">
import { computed } from 'vue'
import type { ChargeType } from '@/types'
import { CHARGE_TYPE_MAP } from '@/utils/constants'

const props = defineProps<{ type: ChargeType }>()
const meta = computed(() => CHARGE_TYPE_MAP[props.type])
</script>

<template>
  <span class="badge" :style="{ '--c': meta.color }">{{ meta.shortLabel }}</span>
</template>

<style scoped>
.badge {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 99px;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--c);
  border: 1px solid color-mix(in srgb, var(--c) 60%, transparent);
  background: color-mix(in srgb, var(--c) 12%, transparent);
  text-shadow: 0 0 8px color-mix(in srgb, var(--c) 70%, transparent);
}
</style>

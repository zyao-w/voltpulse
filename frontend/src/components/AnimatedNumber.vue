<script setup lang="ts">
import { computed } from 'vue'
import { useCountUp } from '@/composables/useCountUp'
import { fmtNum } from '@/utils/format'

const props = withDefaults(
  defineProps<{ value: number | null; decimals?: number; prefix?: string; duration?: number }>(),
  { decimals: 0, prefix: '', duration: 900 },
)

const display = useCountUp(() => props.value, props.duration)
const text = computed(() =>
  props.value == null ? '—' : `${props.prefix}${fmtNum(display.value, props.decimals)}`,
)
</script>

<template>
  <span class="num">{{ text }}</span>
</template>

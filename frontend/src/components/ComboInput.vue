<script setup lang="ts">
import { computed, ref, useId } from 'vue'

/** 自訂的輸入建議選單，取代瀏覽器原生 <datalist>（Safari 的樣式無法調整） */
const props = defineProps<{
  modelValue: string
  options: string[]
  id?: string
  placeholder?: string
  maxlength?: number
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const listId = useId()
const open = ref(false)
const active = ref(-1)

const matches = computed(() => {
  const q = props.modelValue.trim().toLowerCase()
  return props.options.filter((o) => o.toLowerCase() !== q && (!q || o.toLowerCase().includes(q)))
})
const visible = computed(() => open.value && matches.value.length > 0)

function pick(value: string) {
  emit('update:modelValue', value)
  open.value = false
  active.value = -1
}

function onInput(e: Event) {
  emit('update:modelValue', (e.target as HTMLInputElement).value)
  open.value = true
  active.value = -1
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!visible.value) {
      open.value = true
      return
    }
    const n = matches.value.length
    active.value = e.key === 'ArrowDown' ? (active.value + 1) % n : (active.value - 1 + n) % n
  } else if (e.key === 'Enter' && visible.value && active.value >= 0) {
    e.preventDefault()
    pick(matches.value[active.value]!)
  } else if (e.key === 'Escape' && visible.value) {
    e.stopPropagation()
    open.value = false
  }
}
</script>

<template>
  <div class="combo">
    <input
      :id="id"
      type="text"
      role="combobox"
      autocomplete="off"
      aria-autocomplete="list"
      :aria-expanded="visible"
      :aria-controls="listId"
      :aria-activedescendant="active >= 0 ? `${listId}-${active}` : undefined"
      :value="modelValue"
      :placeholder="placeholder"
      :maxlength="maxlength"
      @input="onInput"
      @focus="open = true"
      @blur="open = false"
      @keydown="onKey"
    />
    <Transition name="pop">
      <ul v-if="visible" :id="listId" class="menu" role="listbox">
        <li
          v-for="(o, i) in matches"
          :id="`${listId}-${i}`"
          :key="o"
          role="option"
          :aria-selected="i === active"
          :class="{ on: i === active }"
          @mousedown.prevent="pick(o)"
          @mouseenter="active = i"
        >{{ o }}</li>
      </ul>
    </Transition>
  </div>
</template>

<style scoped>
.combo { position: relative; }
.menu {
  position: absolute;
  z-index: 40;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  max-height: 220px;
  overflow-y: auto;
  margin: 0;
  padding: 6px;
  list-style: none;
  background: linear-gradient(160deg, #10192b, #0b1220);
  border: 1px solid rgba(0, 240, 255, 0.28);
  border-radius: 12px;
  box-shadow: 0 18px 40px -12px rgba(0, 0, 0, 0.9), 0 0 24px -12px rgba(0, 240, 255, 0.3);
}
.menu li {
  padding: 9px 12px;
  font-size: 0.9rem;
  color: var(--muted);
  border-radius: 8px;
  cursor: pointer;
}
.menu li.on { color: var(--cyan); background: rgba(0, 240, 255, 0.1); }
.pop-enter-active, .pop-leave-active { transition: opacity 0.14s, transform 0.14s; }
.pop-enter-from, .pop-leave-to { opacity: 0; transform: translateY(-4px); }
</style>

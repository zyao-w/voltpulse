<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { t } from '@/i18n'

defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <div class="backdrop" @click.self="emit('close')">
      <div class="dialog" role="dialog" aria-modal="true" :aria-label="title">
        <header class="dlg-head">
          <h3>{{ title }}</h3>
          <button class="icon-btn" type="button" :aria-label="t('common.close')" @click="emit('close')">✕</button>
        </header>
        <div class="dlg-body"><slot /></div>
        <footer v-if="$slots.footer" class="dlg-foot"><slot name="footer" /></footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(2, 4, 12, 0.75);
  backdrop-filter: blur(6px);
  animation: fade 0.2s ease-out;
}
.dialog {
  width: min(520px, 100%);
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  background: linear-gradient(160deg, #10192b, #0b1220);
  border: 1px solid rgba(0, 240, 255, 0.28);
  box-shadow: 0 24px 60px -20px rgba(0, 0, 0, 0.9), 0 0 30px -12px rgba(0, 240, 255, 0.3);
  animation: pop 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.2);
}
.dlg-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid var(--line);
}
.dlg-head h3 {
  margin: 0;
  font-size: 1rem;
  color: var(--cyan);
}
.icon-btn {
  background: none;
  border: 0;
  color: var(--muted);
  font-size: 1rem;
  cursor: pointer;
}
.icon-btn:hover { color: var(--cyan); }
.dlg-body { padding: 16px 18px; overflow-y: auto; }
.dlg-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 18px;
  border-top: 1px solid var(--line);
}
@keyframes fade { from { opacity: 0; } }
@keyframes pop { from { opacity: 0; transform: translateY(12px) scale(0.96); } }
</style>

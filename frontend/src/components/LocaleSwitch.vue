<script setup lang="ts">
import { currentLocale, LOCALES, setLocale, t, type Locale } from '@/i18n'

const labels: Record<Locale, () => string> = {
  en: () => t('lang.en'),
  'zh-TW': () => t('lang.zhTW'),
}
</script>

<template>
  <div class="locale" role="group" :aria-label="t('lang.label')">
    <button
      v-for="l in LOCALES"
      :key="l"
      type="button"
      :class="{ on: currentLocale() === l }"
      :aria-pressed="currentLocale() === l"
      :lang="l"
      @click="setLocale(l)"
    >{{ labels[l]() }}</button>
  </div>
</template>

<style scoped>
.locale { display: inline-flex; padding: 2px; border: 1px solid var(--line); border-radius: 8px; }
.locale button {
  padding: 4px 10px;
  font: inherit;
  font-size: 0.78rem;
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
  transition: color 0.2s, background 0.2s;
}
.locale button:hover { color: var(--text); }
.locale button.on { color: var(--cyan); background: rgba(0, 240, 255, 0.1); }
</style>

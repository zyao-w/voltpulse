<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { t } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { useChargingStore } from '@/stores/charging'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const store = useChargingStore()

const isPublic = computed(() => !!route.meta.public)

function logout() {
  auth.logout()
  router.replace({ name: 'login' })
}

interface NavItem { to: string; name: string; labelKey: 'dashboard' | 'history' | 'add' | 'analytics' | 'settings'; icon: string; primary?: boolean }
const nav: NavItem[] = [
  { to: '/', name: 'dashboard', labelKey: 'dashboard', icon: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z' },
  { to: '/history', name: 'history', labelKey: 'history', icon: 'M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z' },
  { to: '/add', name: 'add', labelKey: 'add', icon: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z', primary: true },
  { to: '/analytics', name: 'analytics', labelKey: 'analytics', icon: 'M5 9.2h3V19H5V9.2zM10.6 5h2.8v14h-2.8V5zm5.6 8H19v6h-2.8v-6z' },
  { to: '/settings', name: 'settings', labelKey: 'settings', icon: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z' },
]

/** 編輯頁視為「新增」分頁的延伸 */
const activeName = computed(() => (route.name === 'edit' ? 'add' : String(route.name)))
const hideFab = computed(() => route.name === 'add' || route.name === 'edit')
</script>

<template>
  <div class="bg" aria-hidden="true">
    <span class="gridlines" />
  </div>

  <header v-if="!isPublic" class="topbar">
    <RouterLink to="/" class="logo">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z" /></svg>
      <span>VOLT<b>PULSE</b></span>
    </RouterLink>
    <nav class="nav-desktop" :aria-label="t('nav.main')">
      <RouterLink v-for="n in nav" :key="n.name" :to="n.to" :class="{ active: activeName === n.name, add: n.primary }">
        {{ n.primary ? t('common.addRecord') : t(`nav.${n.labelKey}`) }}
      </RouterLink>
    </nav>
    <button class="logout" type="button" :title="auth.username ? t('nav.logoutAs', { user: auth.username }) : t('nav.logout')" @click="logout">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5-5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z" /></svg>
      <span>{{ t('nav.logout') }}</span>
    </button>
  </header>

  <main class="page">
    <div v-if="!isPublic && store.loadError" class="banner" role="alert">
      <span>{{ store.loadError }}</span>
      <button class="btn small" type="button" :disabled="store.loading" @click="store.load()">{{ t('common.retry') }}</button>
    </div>
    <RouterView v-slot="{ Component }">
      <Transition name="page" mode="out-in">
        <component :is="Component" :key="route.fullPath" />
      </Transition>
    </RouterView>
  </main>

  <RouterLink v-if="!hideFab && !isPublic" to="/add" class="fab" :aria-label="t('common.addRecord')">
    <svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" /></svg>
  </RouterLink>

  <nav v-if="!isPublic" class="tabbar" :aria-label="t('nav.main')">
    <RouterLink v-for="n in nav" :key="n.name" :to="n.to" :class="{ active: activeName === n.name, add: n.primary }">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="n.icon" /></svg>
      <span>{{ t(`nav.${n.labelKey}`) }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
/* ---------- 背景（沿用舊版 obsidian + 淡色光暈） ---------- */
.bg {
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  background-color: var(--bg);
  background-image:
    radial-gradient(ellipse 80% 50% at 50% -15%, rgba(0, 240, 255, 0.09), transparent 65%),
    radial-gradient(ellipse 60% 45% at 88% 82%, rgba(0, 229, 153, 0.05), transparent 60%),
    radial-gradient(ellipse 50% 40% at 10% 60%, rgba(155, 109, 255, 0.045), transparent 65%);
}
.gridlines {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(to right, rgba(0, 240, 255, 0.03) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(0, 240, 255, 0.03) 1px, transparent 1px);
  background-size: 40px 40px;
  mask-image: radial-gradient(ellipse at 50% 30%, #000 20%, transparent 80%);
}

/* ---------- 頂欄 ---------- */
.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  padding: 12px clamp(14px, 4vw, 36px);
  background: rgba(5, 9, 18, 0.78);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--line);
}
.logo { display: flex; align-items: center; gap: 8px; font-family: var(--font-display); font-weight: 700; letter-spacing: 0.14em; font-size: 1.05rem; }
.logo svg { width: 22px; fill: var(--cyan); filter: drop-shadow(0 0 6px var(--cyan)); animation: pulse 2.4s ease-in-out infinite; }
.logo b { color: var(--cyan); text-shadow: 0 0 12px var(--cyan); }
.nav-desktop { display: none; gap: 6px; align-items: center; margin-left: auto; }
.logout { display: inline-flex; align-items: center; gap: 6px; margin-left: auto; padding: 7px 10px; font: inherit; font-size: 0.82rem; color: var(--muted); background: transparent; border: 1px solid var(--line); border-radius: 8px; cursor: pointer; transition: color 0.2s, border-color 0.2s; }
.logout:hover { color: var(--coral); border-color: rgba(255, 77, 109, 0.5); }
.logout svg { width: 16px; fill: currentColor; }
.banner { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; padding: 10px 14px; font-size: 0.85rem; color: var(--coral); background: rgba(255, 77, 109, 0.08); border: 1px solid rgba(255, 77, 109, 0.4); border-radius: 10px; }
.nav-desktop a { padding: 8px 14px; font-size: 0.88rem; color: var(--muted); border-radius: 8px; transition: color 0.2s, background 0.2s, box-shadow 0.2s; }
.nav-desktop a:hover { color: var(--text); background: rgba(255, 255, 255, 0.05); }
.nav-desktop a.active { color: var(--cyan); text-shadow: 0 0 10px var(--cyan); background: rgba(0, 240, 255, 0.08); }
.nav-desktop a.add { margin-left: 10px; color: #04121a; font-weight: 700; background: var(--cyan); text-shadow: none; box-shadow: 0 0 22px -4px rgba(0, 240, 255, 0.55); }
.nav-desktop a.add:hover { box-shadow: 0 0 26px -2px rgba(0, 240, 255, 0.75); }

/* ---------- 主內容 ---------- */
.page { max-width: 1180px; margin: 0 auto; padding: 22px clamp(14px, 4vw, 36px) 96px; }
.page-enter-active, .page-leave-active { transition: opacity 0.2s, transform 0.2s; }
.page-enter-from { opacity: 0; transform: translateY(10px); }
.page-leave-to { opacity: 0; transform: translateY(-6px); }

/* ---------- FAB（桌面） ---------- */
.fab {
  position: fixed;
  right: 28px;
  bottom: 28px;
  z-index: 30;
  display: none;
  place-items: center;
  width: 62px;
  height: 62px;
  border-radius: 50%;
  background: var(--cyan);
  box-shadow: 0 0 28px -2px rgba(0, 240, 255, 0.65);
  transition: transform 0.2s;
  animation: fabpulse 2.6s ease-in-out infinite;
}
.fab:hover { transform: scale(1.1) rotate(90deg); }
.fab svg { width: 30px; fill: #04121a; }

/* ---------- 底部分頁列（手機） ---------- */
.tabbar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  align-items: end;
  padding: 8px 6px calc(8px + env(safe-area-inset-bottom));
  background: rgba(5, 9, 18, 0.94);
  backdrop-filter: blur(14px);
}
/* 上緣漸層：內容捲到選單後面時慢慢淡出，不再有一條硬邊線 */
.tabbar::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 100%;
  height: 36px;
  pointer-events: none;
  background: linear-gradient(to top, rgba(5, 9, 18, 0.94), rgba(5, 9, 18, 0));
}
.tabbar a { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 5px 0; line-height: 1.2; font-size: 0.68rem; color: var(--muted); }
.tabbar svg { width: 22px; fill: currentColor; }
.tabbar a.active { color: var(--cyan); text-shadow: 0 0 8px var(--cyan); }
.tabbar a.active svg { filter: drop-shadow(0 0 6px var(--cyan)); }
/* 要在 ::before 的漸層之上，否則凸出選單的圓形上半部會被漸層蓋住 */
.tabbar a.add { position: relative; z-index: 1; color: #04121a; }
.tabbar a.add svg { width: 46px; padding: 12px; margin-top: -24px; /* 往上凸出，但不撐高選單 */ border-radius: 50%; background: var(--cyan); /* 純色，不加光暈與漸層 */ }
.tabbar a.add span { color: var(--cyan); }

@media (min-width: 820px) {
  .logout { margin-left: 12px; }
  .nav-desktop { display: flex; }
  .tabbar { display: none; }
  .fab { display: grid; }
  .page { padding-bottom: 60px; }
}

@keyframes pulse { 50% { opacity: 0.55; } }
@keyframes fabpulse {
  50% { box-shadow: 0 0 38px 0 rgba(0, 240, 255, 0.85); }
}
</style>

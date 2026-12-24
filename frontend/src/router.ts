import { createRouter, createWebHashHistory } from 'vue-router'
import { useAuthStore } from './stores/auth'
import { useChargingStore } from './stores/charging'

declare module 'vue-router' {
  interface RouteMeta {
    /** titles.* 的 key，用來設定分頁標題 */
    titleKey?: 'login' | 'dashboard' | 'add' | 'edit' | 'history' | 'analytics' | 'settings'
    /** true 代表不需要登入 */
    public?: boolean
  }
}

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', name: 'login', component: () => import('./views/LoginView.vue'), meta: { titleKey: 'login', public: true } },
    { path: '/', name: 'dashboard', component: () => import('./views/DashboardView.vue'), meta: { titleKey: 'dashboard' } },
    { path: '/add', name: 'add', component: () => import('./views/AddRecordView.vue'), meta: { titleKey: 'add' } },
    { path: '/records/:id/edit', name: 'edit', component: () => import('./views/AddRecordView.vue'), props: true, meta: { titleKey: 'edit' } },
    { path: '/history', name: 'history', component: () => import('./views/HistoryView.vue'), meta: { titleKey: 'history' } },
    { path: '/analytics', name: 'analytics', component: () => import('./views/AnalyticsView.vue'), meta: { titleKey: 'analytics' } },
    { path: '/settings', name: 'settings', component: () => import('./views/SettingsView.vue'), meta: { titleKey: 'settings' } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()

  if (to.meta.public) {
    return to.name === 'login' && auth.isAuthenticated ? { path: '/' } : true
  }
  if (!auth.isAuthenticated) {
    auth.logout() // token 已過期時一併清掉
    return { name: 'login', query: to.fullPath === '/' ? {} : { redirect: to.fullPath } }
  }
  // 進入頁面前先確保資料已從伺服器載入（失敗時由 App 顯示錯誤列與重試）
  await useChargingStore().ensureLoaded()
  return true
})

export default router

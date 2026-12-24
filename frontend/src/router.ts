import { createRouter, createWebHashHistory } from 'vue-router'
import { useAuthStore } from './stores/auth'
import { useChargingStore } from './stores/charging'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    /** true 代表不需要登入 */
    public?: boolean
  }
}

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', name: 'login', component: () => import('./views/LoginView.vue'), meta: { title: '登入', public: true } },
    { path: '/', name: 'dashboard', component: () => import('./views/DashboardView.vue'), meta: { title: 'Dashboard' } },
    { path: '/add', name: 'add', component: () => import('./views/AddRecordView.vue'), meta: { title: '新增充電紀錄' } },
    { path: '/records/:id/edit', name: 'edit', component: () => import('./views/AddRecordView.vue'), props: true, meta: { title: '編輯充電紀錄' } },
    { path: '/history', name: 'history', component: () => import('./views/HistoryView.vue'), meta: { title: '充電歷史' } },
    { path: '/analytics', name: 'analytics', component: () => import('./views/AnalyticsView.vue'), meta: { title: '統計分析' } },
    { path: '/settings', name: 'settings', component: () => import('./views/SettingsView.vue'), meta: { title: '設定' } },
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

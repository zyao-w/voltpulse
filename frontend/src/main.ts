import { createPinia } from 'pinia'
import { createApp, watchEffect } from 'vue'
import { onUnauthorized } from './api'
import App from './App.vue'
import { applyDocumentLanguage, currentLocale, i18n } from './i18n'
import router from './router'
import { useAuthStore } from './stores/auth'
import './styles/main.css'

const app = createApp(App).use(createPinia()).use(router).use(i18n)

// 後端回 401（token 過期或失效）：登出並導向登入頁，登入後回到原本的頁面
onUnauthorized(() => {
  useAuthStore().logout()
  const current = router.currentRoute.value
  if (current.name !== 'login') {
    router.replace({ name: 'login', query: current.fullPath === '/' ? {} : { redirect: current.fullPath } })
  }
})

// 語言或頁面改變時，同步 <html lang> 與分頁標題
watchEffect(() => {
  currentLocale()
  const key = router.currentRoute.value.meta.titleKey
  applyDocumentLanguage(key ? `titles.${key}` : undefined)
})

app.mount('#app')

<script setup lang="ts">
import { ref, useId } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api'
import FormField from '@/components/FormField.vue'
import { t } from '@/i18n'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const userId = useId()
const passId = useId()
const username = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')

async function submit() {
  if (busy.value) return
  if (!username.value.trim() || !password.value) {
    error.value = t('login.missing')
    return
  }
  busy.value = true
  error.value = ''
  try {
    await auth.login(username.value.trim(), password.value)
    const target = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : '/'
    await router.replace(target)
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : t('errors.loginFailed')
    password.value = ''
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="login">
    <form class="card" novalidate @submit.prevent="submit">
      <div class="brand">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z" /></svg>
        <span>VOLT<b>PULSE</b></span>
      </div>
      <p class="sub">{{ t('login.subtitle') }}</p>

      <FormField :label="t('login.username')" :for-id="userId">
        <input :id="userId" v-model="username" type="text" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" autofocus />
      </FormField>
      <FormField :label="t('login.password')" :for-id="passId">
        <input :id="passId" v-model="password" type="password" autocomplete="current-password" />
      </FormField>

      <p v-if="error" class="err" role="alert">{{ error }}</p>
      <button class="btn primary" type="submit" :disabled="busy">{{ busy ? t('login.busy') : t('login.submit') }}</button>
    </form>
  </div>
</template>

<style scoped>
.login { min-height: 80vh; display: grid; place-items: center; }
.card {
  width: min(380px, 100%);
  display: grid;
  gap: 16px;
  padding: 28px 24px;
  border-radius: 16px;
  background: linear-gradient(160deg, rgba(16, 25, 43, 0.92) 0%, rgba(9, 15, 27, 0.95) 100%);
  border: 1px solid rgba(0, 240, 255, 0.28);
  box-shadow: 0 24px 60px -24px rgba(0, 0, 0, 0.9), 0 0 36px -14px rgba(0, 240, 255, 0.35);
}
.brand { display: flex; align-items: center; justify-content: center; gap: 10px; font-family: var(--font-display); font-weight: 700; font-size: 1.4rem; letter-spacing: 0.14em; }
.brand svg { width: 28px; fill: var(--cyan); filter: drop-shadow(0 0 6px var(--cyan)); }
.brand b { color: var(--cyan); text-shadow: 0 0 14px rgba(0, 240, 255, 0.6); }
.sub { margin: -6px 0 4px; text-align: center; font-size: 0.82rem; color: var(--muted); }
.err { margin: 0; font-size: 0.82rem; color: var(--coral); text-align: center; }
.btn { padding: 12px; font-size: 1rem; }
</style>

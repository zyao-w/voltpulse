import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { authApi, tokenStorage } from '@/api'
import { decodeJwt, isTokenValid } from '@/utils/jwt'
import { useChargingStore } from './charging'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(tokenStorage.get())
  const isAuthenticated = computed(() => isTokenValid(token.value))
  const username = computed(() => (token.value ? (decodeJwt(token.value)?.sub ?? null) : null))

  async function login(user: string, password: string): Promise<void> {
    const res = await authApi.login(user, password)
    tokenStorage.set(res.access_token)
    token.value = res.access_token
  }

  function logout(): void {
    tokenStorage.clear()
    token.value = null
    useChargingStore().clear()
  }

  return { token, isAuthenticated, username, login, logout }
})

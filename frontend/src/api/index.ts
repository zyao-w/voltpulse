import type {
  ChargeType,
  ChargingRecord,
  ChargingRecordInput,
  ImportResult,
  PersistedState,
  SortOrder,
  TokenResponse,
  VehicleSettings,
} from '@/types'
import { request } from './client'

export { ApiError, onUnauthorized, tokenStorage } from './client'

export const authApi = {
  login: (username: string, password: string) =>
    request<TokenResponse>('POST', '/auth/login', { body: { username, password }, auth: false }),
}

export const settingsApi = {
  get: () => request<VehicleSettings>('GET', '/settings'),
  update: (settings: VehicleSettings) => request<VehicleSettings>('PUT', '/settings', { body: settings }),
}

export interface ListRecordsParams {
  type?: ChargeType
  sort?: SortOrder
  limit?: number
  offset?: number
}

export const recordsApi = {
  list: (params: ListRecordsParams = {}) => {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) if (v !== undefined) q.set(k, String(v))
    const qs = q.toString()
    return request<ChargingRecord[]>('GET', `/records${qs ? `?${qs}` : ''}`)
  },
  create: (input: ChargingRecordInput) => request<ChargingRecord>('POST', '/records', { body: input }),
  update: (id: string, input: ChargingRecordInput) =>
    request<ChargingRecord>('PUT', `/records/${encodeURIComponent(id)}`, { body: input }),
  remove: (id: string) => request<void>('DELETE', `/records/${encodeURIComponent(id)}`),
  clear: () => request<void>('DELETE', '/records'),
}

export const dataApi = {
  export: () => request<PersistedState>('GET', '/data/export'),
  import: (state: PersistedState) => request<ImportResult>('PUT', '/data/import', { body: state }),
}

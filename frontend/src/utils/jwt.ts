/** 只讀取 JWT payload（不驗證簽章，驗證由後端負責）。用來判斷是否過期與顯示使用者名稱。 */
export interface JwtPayload {
  sub?: string
  exp?: number
}

export function decodeJwt(token: string): JwtPayload | null {
  try {
    const part = token.split('.')[1]
    if (!part) return null
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/')
    const json = decodeURIComponent(
      atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='))
        .split('')
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join(''),
    )
    return JSON.parse(json) as JwtPayload
  } catch {
    return null
  }
}

export function isTokenValid(token: string | null, nowMs: number = Date.now()): boolean {
  if (!token) return false
  const exp = decodeJwt(token)?.exp
  return typeof exp === 'number' && exp * 1000 > nowMs + 5_000
}

import type { GatewayCredentials } from '../types/chat'

const STORAGE_KEY = 'openclaw-web.credentials.v1'

export function getStoredCredentials(): GatewayCredentials | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return tryLegacyOpenClawSettings()
    const parsed = JSON.parse(raw) as GatewayCredentials
    if (!parsed.wsUrl) return null
    return {
      wsUrl: parsed.wsUrl,
      token: parsed.token ?? '',
      authMode: parsed.authMode === 'password' ? 'password' : 'token',
    }
  } catch {
    return null
  }
}

function tryLegacyOpenClawSettings(): GatewayCredentials | null {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith('openclaw.control.settings.v1')) continue
      const raw = localStorage.getItem(key)
      if (!raw) continue
      const settings = JSON.parse(raw) as Record<string, unknown>
      const token = typeof settings.token === 'string' ? settings.token : ''
      const password = typeof settings.password === 'string' ? settings.password : ''
      const authMode =
        settings.authMode === 'password' || password ? 'password' : 'token'
      const wsUrl = resolveDefaultWsUrl()
      return { wsUrl, token: authMode === 'password' ? password : token, authMode }
    }
  } catch {
    /* ignore */
  }
  return null
}

export function storeCredentials(credentials: GatewayCredentials): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(credentials))
}

export function clearCredentials(): void {
  localStorage.removeItem(STORAGE_KEY)
}

export function resolveDefaultWsUrl(): string {
  if (import.meta.env.DEV) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${proto}//${window.location.host}/gateway`
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${window.location.host}`
}

export function normalizeWsUrl(url: string): string {
  let trimmed = url.trim()
  if (!trimmed) return resolveDefaultWsUrl()
  if (trimmed.startsWith('http://')) trimmed = `ws://${trimmed.slice(7)}`
  if (trimmed.startsWith('https://')) trimmed = `wss://${trimmed.slice(8)}`

  // 开发模式下，代理地址始终跟随当前 Vite 端口，避免 localStorage 里残留旧端口
  if (import.meta.env.DEV) {
    try {
      const parsed = new URL(trimmed)
      if (
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
        parsed.pathname === '/gateway'
      ) {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
        return `${proto}//${window.location.host}/gateway`
      }
    } catch {
      /* ignore invalid URL */
    }
  }

  return trimmed
}

export function normalizeCredentials(credentials: GatewayCredentials): GatewayCredentials {
  return {
    ...credentials,
    wsUrl: normalizeWsUrl(credentials.wsUrl),
    token: credentials.token.trim(),
  }
}

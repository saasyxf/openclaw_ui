export function resolveSessionKey(raw: string | null | undefined): string {
  const value = (raw ?? 'agent:main:main').trim()
  if (!value) return 'agent:main:main'
  if (value.startsWith('agent:')) return value
  if (value === 'main') return 'agent:main:main'
  if (value === 'global') return 'global'
  return `agent:main:${value}`
}

export function extractAgentId(sessionKey: string): string | undefined {
  if (!sessionKey.startsWith('agent:')) return undefined
  const parts = sessionKey.split(':')
  return parts[1] || undefined
}

export function sessionLabel(sessionKey: string): string {
  if (sessionKey === 'agent:main:main' || sessionKey === 'main') return 'Main Session'
  const parts = sessionKey.split(':')
  const tail = parts[parts.length - 1]
  if (tail === 'main') return 'Main Session'
  if (tail === 'global') return 'Global'
  return tail || sessionKey
}

export function sessionKeyFromLocation(): string {
  const params = new URLSearchParams(window.location.search)
  return resolveSessionKey(params.get('session'))
}

export function setSessionInUrl(sessionKey: string): void {
  const url = new URL(window.location.href)
  url.searchParams.set('session', sessionKey)
  if (!url.pathname.includes('chat')) {
    url.pathname = url.pathname.replace(/\/?$/, '/chat')
  }
  window.history.replaceState({}, '', url.toString())
}

export function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(Math.round(n))
}

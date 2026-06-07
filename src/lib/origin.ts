export function getBrowserOrigin(): string {
  return window.location.origin
}

export function isOriginNotAllowedError(message: string | null | undefined): boolean {
  if (!message) return false
  const lower = message.toLowerCase()
  return (
    lower.includes('origin not allowed') ||
    lower.includes('control_ui_origin_not_allowed') ||
    lower.includes('allowedorigins')
  )
}

/** 页面来源与 WebSocket 目标不同源（开发机访问远程 Gateway 时常见） */
export function isCrossOriginGatewayUrl(wsUrl: string): boolean {
  try {
    const pageOrigin = getBrowserOrigin()
    const parsed = new URL(wsUrl)
    const wsOrigin = `${parsed.protocol === 'wss:' ? 'https:' : 'http:'}//${parsed.host}`
    return wsOrigin !== pageOrigin
  } catch {
    return false
  }
}

export function buildAllowedOriginsConfig(extraOrigins: string[] = []): string {
  const origins = new Set<string>([getBrowserOrigin(), ...extraOrigins.filter(Boolean)])
  return JSON.stringify(
    {
      gateway: {
        controlUi: {
          allowedOrigins: [...origins],
        },
      },
    },
    null,
    2,
  )
}

export function buildAllowedOriginsCli(extraOrigins: string[] = []): string {
  const origins = [...new Set([getBrowserOrigin(), ...extraOrigins.filter(Boolean)])]
  return `openclaw config set gateway.controlUi.allowedOrigins '${JSON.stringify(origins)}'`
}

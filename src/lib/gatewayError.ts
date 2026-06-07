export function parseGatewayError(err: unknown): string {
  if (typeof err === 'string') return err
  if (err instanceof Error) return err.message
  if (!err || typeof err !== 'object') return '连接失败'

  const record = err as Record<string, unknown>
  if (typeof record.message === 'string' && record.message) return record.message

  const details = record.details as Record<string, unknown> | undefined
  if (details) {
    if (typeof details.reason === 'string' && details.reason) return details.reason
    if (typeof details.message === 'string' && details.message) return details.message
  }

  if (typeof record.code === 'string' && record.code) {
    return `Gateway 错误：${record.code}`
  }

  return '连接失败'
}

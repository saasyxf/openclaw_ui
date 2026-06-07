import type { CronJob, CronPayload, CronSchedule, RunStatus } from '../types/cron'

export function formatRelativeTime(ts: number | null | undefined): string {
  if (ts == null || !Number.isFinite(ts)) return '—'
  const diff = ts - Date.now()
  const abs = Math.abs(diff)
  const suffix = diff >= 0 ? '后' : '前'
  if (abs < 60000) return `${Math.round(abs / 1000)} 秒${suffix}`
  if (abs < 3600000) return `${Math.round(abs / 60000)} 分钟${suffix}`
  if (abs < 86400000) return `${Math.round(abs / 3600000)} 小时${suffix}`
  return `${Math.round(abs / 86400000)} 天${suffix}`
}

export function formatDatetime(ts: number | null | undefined): string {
  if (ts == null || !Number.isFinite(ts)) return '—'
  return new Date(ts).toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDuration(ms: number): string {
  if (ms % 86400000 === 0) return `${ms / 86400000} 天`
  if (ms % 3600000 === 0) return `${ms / 3600000} 小时`
  if (ms % 60000 === 0) return `${ms / 60000} 分钟`
  return `${Math.round(ms / 1000)} 秒`
}

export function formatSchedule(schedule: CronSchedule): string {
  if (schedule.kind === 'at') {
    const t = Date.parse(schedule.at)
    return Number.isFinite(t) ? `一次性 ${formatDatetime(t)}` : `At ${schedule.at}`
  }
  if (schedule.kind === 'every') return `每 ${formatDuration(schedule.everyMs)}`
  return `Cron ${schedule.expr}${schedule.tz ? ` (${schedule.tz})` : ''}`
}

export function formatPayload(payload: CronPayload): string {
  if (payload.kind === 'systemEvent') return `系统: ${payload.text}`
  return `Agent: ${payload.message}`
}

export function formatPayloadDetail(job: CronJob): string {
  const payload = job.payload
  const base = formatPayload(payload)
  const delivery = job.delivery
  if (!delivery || delivery.mode === 'none') return base
  const extra =
    delivery.mode === 'webhook'
      ? delivery.to
        ? ` (${delivery.to})`
        : ''
      : delivery.channel || delivery.to
        ? ` (${delivery.channel ?? 'last'}${delivery.to ? ` → ${delivery.to}` : ''})`
        : ''
  return `${base} · ${delivery.mode}${extra}`
}

export function getJobLastStatus(job: CronJob): RunStatus {
  return job.state?.lastRunStatus ?? job.state?.lastStatus ?? 'unknown'
}

export function statusLabel(status: RunStatus): string {
  switch (status) {
    case 'ok':
      return '成功'
    case 'error':
      return '失败'
    case 'skipped':
      return '跳过'
    default:
      return '未知'
  }
}

export function statusClass(status: RunStatus): string {
  switch (status) {
    case 'ok':
      return 'text-green-400 border-green-400/30 bg-green-400/10'
    case 'error':
      return 'text-red-400 border-red-400/30 bg-red-400/10'
    case 'skipped':
      return 'text-yellow-400 border-yellow-400/30 bg-yellow-400/10'
    default:
      return 'text-on-surface-variant border-glass-stroke bg-white/5'
  }
}

export function jobSummaryLine(job: CronJob): string {
  const next = job.state?.nextRunAtMs ? formatDatetime(job.state.nextRunAtMs) : '—'
  const last = job.state?.lastRunAtMs ? formatDatetime(job.state.lastRunAtMs) : '—'
  return `${statusLabel(getJobLastStatus(job))} · 下次 ${next} · 上次 ${last}`
}

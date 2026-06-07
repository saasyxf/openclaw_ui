import type {
  CronFailureAlert,
  CronFormState,
  CronJob,
  CronPayload,
  CronQuickCreateDraft,
  CronSchedule,
  EveryUnit,
} from '../types/cron'

export const DEFAULT_CRON_FORM: CronFormState = {
  name: '',
  description: '',
  agentId: '',
  sessionKey: '',
  clearAgent: false,
  enabled: true,
  deleteAfterRun: true,
  scheduleKind: 'every',
  scheduleAt: '',
  everyAmount: '30',
  everyUnit: 'minutes',
  cronExpr: '0 7 * * *',
  cronTz: '',
  scheduleExact: false,
  staggerAmount: '',
  staggerUnit: 'seconds',
  sessionTarget: 'isolated',
  wakeMode: 'now',
  payloadKind: 'agentTurn',
  payloadText: '',
  payloadModel: '',
  payloadThinking: '',
  payloadLightContext: false,
  deliveryMode: 'announce',
  deliveryChannel: 'last',
  deliveryTo: '',
  deliveryAccountId: '',
  deliveryBestEffort: false,
  failureAlertMode: 'inherit',
  failureAlertAfter: '2',
  failureAlertCooldownSeconds: '3600',
  failureAlertChannel: 'last',
  failureAlertTo: '',
  failureAlertDeliveryMode: 'announce',
  failureAlertAccountId: '',
  timeoutSeconds: '',
}

export const DEFAULT_QUICK_CREATE: CronQuickCreateDraft = {
  prompt: '',
  name: '',
  schedulePreset: 'every-morning',
  deliveryPreset: 'notify',
}

function parseNum(value: string, fallback = 0): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function toLocalDatetimeInput(iso: string): string {
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return ''
  const d = new Date(t)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function everyMsToForm(ms: number): { everyAmount: string; everyUnit: EveryUnit } {
  if (ms % 86400000 === 0) {
    return { everyAmount: String(Math.max(1, ms / 86400000)), everyUnit: 'days' }
  }
  if (ms % 3600000 === 0) {
    return { everyAmount: String(Math.max(1, ms / 3600000)), everyUnit: 'hours' }
  }
  return { everyAmount: String(Math.max(1, Math.ceil(ms / 60000))), everyUnit: 'minutes' }
}

function staggerMsToForm(staggerMs?: number): {
  scheduleExact: boolean
  staggerAmount: string
  staggerUnit: 'seconds' | 'minutes'
} {
  if (staggerMs === 0) {
    return { scheduleExact: true, staggerAmount: '', staggerUnit: 'seconds' }
  }
  if (typeof staggerMs !== 'number' || !Number.isFinite(staggerMs) || staggerMs < 0) {
    return { scheduleExact: false, staggerAmount: '', staggerUnit: 'seconds' }
  }
  if (staggerMs % 60000 === 0) {
    return {
      scheduleExact: false,
      staggerAmount: String(Math.max(1, staggerMs / 60000)),
      staggerUnit: 'minutes',
    }
  }
  return {
    scheduleExact: false,
    staggerAmount: String(Math.max(1, Math.ceil(staggerMs / 1000))),
    staggerUnit: 'seconds',
  }
}

function getPayload(job: CronJob): CronPayload | null {
  const p = job.payload
  if (!p) return null
  if (p.kind === 'systemEvent' && typeof p.text === 'string') return p
  if (p.kind === 'agentTurn' && typeof p.message === 'string') return p
  return null
}

export function isValidCronJob(job: CronJob): boolean {
  return getPayload(job) !== null
}

export function normalizeDeliveryForm(form: CronFormState): CronFormState {
  const isolatedAgent =
    form.sessionTarget !== 'main' && form.payloadKind === 'agentTurn'
  if (form.deliveryMode === 'announce' && !isolatedAgent) {
    return { ...form, deliveryMode: 'none' }
  }
  return form
}

export function jobToForm(job: CronJob): CronFormState {
  const payload = getPayload(job)
  const every = job.schedule.kind === 'every' ? everyMsToForm(job.schedule.everyMs) : null
  const stagger =
    job.schedule.kind === 'cron' ? staggerMsToForm(job.schedule.staggerMs) : null
  const failure = job.failureAlert

  const form: CronFormState = {
    ...DEFAULT_CRON_FORM,
    name: job.name,
    description: job.description ?? '',
    agentId: job.agentId ?? '',
    sessionKey: job.sessionKey ?? '',
    enabled: job.enabled,
    deleteAfterRun: job.deleteAfterRun ?? false,
    scheduleKind: job.schedule.kind,
    scheduleAt: job.schedule.kind === 'at' ? toLocalDatetimeInput(job.schedule.at) : '',
    everyAmount: every?.everyAmount ?? DEFAULT_CRON_FORM.everyAmount,
    everyUnit: every?.everyUnit ?? DEFAULT_CRON_FORM.everyUnit,
    cronExpr: job.schedule.kind === 'cron' ? job.schedule.expr : DEFAULT_CRON_FORM.cronExpr,
    cronTz: job.schedule.kind === 'cron' ? (job.schedule.tz ?? '') : '',
    scheduleExact: stagger?.scheduleExact ?? false,
    staggerAmount: stagger?.staggerAmount ?? '',
    staggerUnit: stagger?.staggerUnit ?? 'seconds',
    sessionTarget: job.sessionTarget,
    wakeMode: job.wakeMode,
    payloadKind: payload?.kind ?? DEFAULT_CRON_FORM.payloadKind,
    payloadText:
      payload?.kind === 'systemEvent'
        ? payload.text
        : payload?.kind === 'agentTurn'
          ? payload.message
          : '',
    payloadModel: payload?.kind === 'agentTurn' ? (payload.model ?? '') : '',
    payloadThinking: payload?.kind === 'agentTurn' ? (payload.thinking ?? '') : '',
    payloadLightContext: payload?.kind === 'agentTurn' ? payload.lightContext === true : false,
    deliveryMode: job.delivery?.mode ?? 'none',
    deliveryChannel: job.delivery?.channel ?? 'last',
    deliveryTo: job.delivery?.to ?? '',
    deliveryAccountId: job.delivery?.accountId ?? '',
    deliveryBestEffort: job.delivery?.bestEffort ?? false,
    failureAlertMode:
      failure === false ? 'disabled' : failure && typeof failure === 'object' ? 'custom' : 'inherit',
    failureAlertAfter:
      failure && typeof failure === 'object' && typeof failure.after === 'number'
        ? String(failure.after)
        : DEFAULT_CRON_FORM.failureAlertAfter,
    failureAlertCooldownSeconds:
      failure && typeof failure === 'object' && typeof failure.cooldownMs === 'number'
        ? String(Math.floor(failure.cooldownMs / 1000))
        : DEFAULT_CRON_FORM.failureAlertCooldownSeconds,
    failureAlertChannel:
      failure && typeof failure === 'object' ? (failure.channel ?? 'last') : 'last',
    failureAlertTo: failure && typeof failure === 'object' ? (failure.to ?? '') : '',
    failureAlertDeliveryMode:
      failure && typeof failure === 'object' ? (failure.mode ?? 'announce') : 'announce',
    failureAlertAccountId:
      failure && typeof failure === 'object' ? (failure.accountId ?? '') : '',
    timeoutSeconds:
      payload?.kind === 'agentTurn' && typeof payload.timeoutSeconds === 'number'
        ? String(payload.timeoutSeconds)
        : '',
  }

  return normalizeDeliveryForm(form)
}

export function validateCronForm(form: CronFormState): Partial<Record<keyof CronFormState, string>> {
  const errors: Partial<Record<keyof CronFormState, string>> = {}
  if (!form.name.trim()) errors.name = '请填写任务名称'

  if (form.scheduleKind === 'at') {
    if (!Number.isFinite(Date.parse(form.scheduleAt))) {
      errors.scheduleAt = '请填写有效的运行时间'
    }
  } else if (form.scheduleKind === 'every') {
    if (parseNum(form.everyAmount, 0) <= 0) errors.everyAmount = '间隔必须大于 0'
  } else {
    if (!form.cronExpr.trim()) errors.cronExpr = '请填写 Cron 表达式'
    if (!form.scheduleExact && form.staggerAmount.trim() && parseNum(form.staggerAmount, 0) <= 0) {
      errors.staggerAmount = '抖动窗口必须大于 0'
    }
  }

  if (!form.payloadText.trim()) {
    errors.payloadText =
      form.payloadKind === 'systemEvent' ? '请填写系统事件内容' : '请填写 Agent 任务内容'
  }

  return errors
}

export function hasFormErrors(errors: Partial<Record<keyof CronFormState, string>>): boolean {
  return Object.keys(errors).length > 0
}

function resolveChannel(
  channel: string,
  preserveLast?: boolean,
): string | undefined {
  const trimmed = channel.trim()
  if (!trimmed) return undefined
  if (trimmed === 'last') return preserveLast ? 'last' : undefined
  return trimmed
}

function buildSchedule(form: CronFormState): CronSchedule {
  if (form.scheduleKind === 'at') {
    const t = Date.parse(form.scheduleAt)
    if (!Number.isFinite(t)) throw new Error('无效的运行时间')
    return { kind: 'at', at: new Date(t).toISOString() }
  }
  if (form.scheduleKind === 'every') {
    const amount = parseNum(form.everyAmount, 0)
    if (amount <= 0) throw new Error('无效的间隔')
    const mult =
      form.everyUnit === 'minutes' ? 60000 : form.everyUnit === 'hours' ? 3600000 : 86400000
    return { kind: 'every', everyMs: amount * mult }
  }
  const expr = form.cronExpr.trim()
  if (!expr) throw new Error('请填写 Cron 表达式')
  if (form.scheduleExact) {
    return { kind: 'cron', expr, tz: form.cronTz.trim() || undefined, staggerMs: 0 }
  }
  const stagger = form.staggerAmount.trim()
  if (!stagger) {
    return { kind: 'cron', expr, tz: form.cronTz.trim() || undefined }
  }
  const staggerVal = parseNum(stagger, 0)
  if (staggerVal <= 0) throw new Error('无效的抖动窗口')
  const staggerMs = form.staggerUnit === 'minutes' ? staggerVal * 60000 : staggerVal * 1000
  return { kind: 'cron', expr, tz: form.cronTz.trim() || undefined, staggerMs }
}

function buildPayload(form: CronFormState, existing?: CronPayload | null): CronPayload {
  if (form.payloadKind === 'systemEvent') {
    const text = form.payloadText.trim()
    if (!text) throw new Error('请填写系统事件内容')
    return { kind: 'systemEvent', text }
  }
  const message = form.payloadText.trim()
  if (!message) throw new Error('请填写 Agent 任务内容')
  const payload: CronPayload = { kind: 'agentTurn', message }
  const model = form.payloadModel.trim()
  if (model) (payload as { model: string }).model = model
  const thinking = form.payloadThinking.trim()
  if (thinking) (payload as { thinking: string }).thinking = thinking
  const timeout = parseNum(form.timeoutSeconds, 0)
  if (timeout > 0) (payload as { timeoutSeconds: number }).timeoutSeconds = timeout
  if (form.payloadLightContext) {
    ;(payload as { lightContext: boolean }).lightContext = true
  } else if (
    existing?.kind === 'agentTurn' &&
    existing.lightContext !== undefined
  ) {
    ;(payload as { lightContext: boolean }).lightContext = false
  }
  return payload
}

function buildFailureAlert(
  form: CronFormState,
  existingChannel?: string,
): CronFailureAlert | false | undefined {
  if (form.failureAlertMode === 'disabled') return false
  if (form.failureAlertMode !== 'custom') return undefined
  const after = parseNum(form.failureAlertAfter.trim(), 0)
  const cooldownRaw = form.failureAlertCooldownSeconds.trim()
  const cooldownSec = cooldownRaw.length > 0 ? parseNum(cooldownRaw, 0) : undefined
  const alert: CronFailureAlert = {
    after: after > 0 ? Math.floor(after) : undefined,
    channel: resolveChannel(form.failureAlertChannel, !!existingChannel),
    to: form.failureAlertTo.trim() || undefined,
    ...(cooldownSec !== undefined && Number.isFinite(cooldownSec) && cooldownSec >= 0
      ? { cooldownMs: Math.floor(cooldownSec * 1000) }
      : {}),
  }
  if (form.failureAlertDeliveryMode) alert.mode = form.failureAlertDeliveryMode
  const accountId = form.failureAlertAccountId.trim()
  if (accountId) alert.accountId = accountId
  return alert
}

export function formToJobPatch(
  form: CronFormState,
  existing?: CronJob | null,
): Record<string, unknown> {
  const normalized = normalizeDeliveryForm(form)
  const schedule = buildSchedule(normalized)
  const existingPayload = existing ? getPayload(existing) : null
  const payload = buildPayload(normalized, existingPayload)

  const mode = normalized.deliveryMode
  let delivery: Record<string, unknown> | undefined
  if (mode && mode !== 'none') {
    delivery = {
      mode,
      ...(mode === 'announce'
        ? { channel: resolveChannel(normalized.deliveryChannel, !!existing?.delivery?.channel) }
        : {}),
      to: normalized.deliveryTo.trim() || undefined,
      accountId: mode === 'announce' ? normalized.deliveryAccountId.trim() || undefined : undefined,
      bestEffort: normalized.deliveryBestEffort,
    }
  } else if (mode === 'none') {
    delivery = { mode: 'none' }
  }

  const agentId = normalized.clearAgent ? null : normalized.agentId.trim()
  const sessionKey = normalized.sessionKey.trim()

  return {
    name: normalized.name.trim(),
    description: normalized.description.trim(),
    agentId: agentId === null ? null : agentId || undefined,
    sessionKey: sessionKey || (existing?.sessionKey ? null : undefined),
    enabled: normalized.enabled,
    deleteAfterRun: normalized.deleteAfterRun,
    schedule,
    sessionTarget: normalized.sessionTarget,
    wakeMode: normalized.wakeMode,
    payload,
    delivery,
    failureAlert: buildFailureAlert(
      normalized,
      existing?.failureAlert && typeof existing.failureAlert === 'object'
        ? existing.failureAlert.channel
        : undefined,
    ),
  }
}

function defaultOnceDatetime(): string {
  const d = new Date()
  d.setHours(d.getHours() + 1, 0, 0, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function quickCreateToForm(draft: CronQuickCreateDraft): CronFormState {
  const form: CronFormState = {
    ...DEFAULT_CRON_FORM,
    name: draft.name || '新定时任务',
    payloadKind: 'agentTurn',
    payloadText: draft.prompt,
    enabled: true,
    deleteAfterRun: false,
    scheduleAt: '',
  }

  switch (draft.schedulePreset) {
    case 'every-morning':
      form.scheduleKind = 'cron'
      form.cronExpr = '0 8 * * *'
      break
    case 'every-evening':
      form.scheduleKind = 'cron'
      form.cronExpr = '0 18 * * *'
      break
    case 'hourly':
      form.scheduleKind = 'every'
      form.everyAmount = '1'
      form.everyUnit = 'hours'
      break
    case 'weekdays':
      form.scheduleKind = 'cron'
      form.cronExpr = '0 9 * * 1-5'
      break
    case 'weekly':
      form.scheduleKind = 'cron'
      form.cronExpr = '0 9 * * 1'
      break
    case 'once':
      form.scheduleKind = 'at'
      form.scheduleAt = defaultOnceDatetime()
      form.deleteAfterRun = true
      break
  }

  switch (draft.deliveryPreset) {
    case 'notify':
      form.sessionTarget = 'isolated'
      form.deliveryMode = 'announce'
      form.wakeMode = 'now'
      break
    case 'silent':
      form.sessionTarget = 'main'
      form.deliveryMode = 'none'
      form.wakeMode = 'now'
      break
    case 'isolated':
      form.sessionTarget = 'isolated'
      form.deliveryMode = 'none'
      form.wakeMode = 'now'
      break
  }

  return normalizeDeliveryForm(form)
}

export function cloneJobToForm(job: CronJob): CronFormState {
  const form = jobToForm(job)
  return { ...form, name: `${form.name} (副本)` }
}

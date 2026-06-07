export type ScheduleKind = 'at' | 'every' | 'cron'
export type PayloadKind = 'systemEvent' | 'agentTurn'
export type SessionTarget = 'main' | 'isolated'
export type WakeMode = 'now' | 'next-heartbeat'
export type DeliveryMode = 'announce' | 'none' | 'webhook'
export type FailureAlertMode = 'inherit' | 'disabled' | 'custom'
export type EveryUnit = 'minutes' | 'hours' | 'days'
export type StaggerUnit = 'seconds' | 'minutes'
export type RunScope = 'all' | 'job'
export type RunStatus = 'ok' | 'error' | 'skipped' | 'unknown'
export type DeliveryStatus = 'delivered' | 'not-delivered' | 'unknown' | 'not-requested'
export type JobsEnabledFilter = 'all' | 'enabled' | 'disabled'
export type JobsScheduleKindFilter = 'all' | ScheduleKind
export type JobsLastStatusFilter = 'all' | RunStatus
export type JobsSortBy = 'nextRunAtMs' | 'lastRunAtMs' | 'name'
export type SortDir = 'asc' | 'desc'

export interface CronScheduleAt {
  kind: 'at'
  at: string
}

export interface CronScheduleEvery {
  kind: 'every'
  everyMs: number
}

export interface CronScheduleCron {
  kind: 'cron'
  expr: string
  tz?: string
  staggerMs?: number
}

export type CronSchedule = CronScheduleAt | CronScheduleEvery | CronScheduleCron

export interface CronPayloadSystemEvent {
  kind: 'systemEvent'
  text: string
}

export interface CronPayloadAgentTurn {
  kind: 'agentTurn'
  message: string
  model?: string
  thinking?: string
  timeoutSeconds?: number
  lightContext?: boolean
}

export type CronPayload = CronPayloadSystemEvent | CronPayloadAgentTurn

export interface CronDelivery {
  mode: DeliveryMode
  channel?: string
  to?: string
  accountId?: string
  bestEffort?: boolean
}

export interface CronFailureAlert {
  after?: number
  channel?: string
  to?: string
  cooldownMs?: number
  mode?: DeliveryMode
  accountId?: string
}

export interface CronJobState {
  nextRunAtMs?: number
  runningAtMs?: number
  lastRunAtMs?: number
  lastRunStatus?: RunStatus
  lastStatus?: RunStatus
  lastError?: string
  lastDeliveryStatus?: DeliveryStatus
  lastDelivered?: boolean
  lastDeliveryError?: string
  consecutiveErrors?: number
  lastDurationMs?: number
}

export interface CronJob {
  id: string
  name: string
  description?: string
  agentId?: string
  sessionKey?: string
  enabled: boolean
  deleteAfterRun?: boolean
  schedule: CronSchedule
  sessionTarget: SessionTarget
  wakeMode: WakeMode
  payload: CronPayload
  delivery?: CronDelivery
  failureAlert?: CronFailureAlert | false
  state?: CronJobState
}

export interface CronStatus {
  enabled?: boolean
  jobs?: number
  nextWakeAtMs?: number | null
}

export interface CronRun {
  id?: string
  jobId?: string
  ts: number
  status?: RunStatus
  deliveryStatus?: DeliveryStatus
  summary?: string
  error?: string
  sessionKey?: string
  runAtMs?: number
  usage?: {
    total_tokens?: number
    input_tokens?: number
    output_tokens?: number
  }
}

export interface CronFormState {
  name: string
  description: string
  agentId: string
  sessionKey: string
  clearAgent: boolean
  enabled: boolean
  deleteAfterRun: boolean
  scheduleKind: ScheduleKind
  scheduleAt: string
  everyAmount: string
  everyUnit: EveryUnit
  cronExpr: string
  cronTz: string
  scheduleExact: boolean
  staggerAmount: string
  staggerUnit: StaggerUnit
  sessionTarget: SessionTarget
  wakeMode: WakeMode
  payloadKind: PayloadKind
  payloadText: string
  payloadModel: string
  payloadThinking: string
  payloadLightContext: boolean
  deliveryMode: DeliveryMode
  deliveryChannel: string
  deliveryTo: string
  deliveryAccountId: string
  deliveryBestEffort: boolean
  failureAlertMode: FailureAlertMode
  failureAlertAfter: string
  failureAlertCooldownSeconds: string
  failureAlertChannel: string
  failureAlertTo: string
  failureAlertDeliveryMode: DeliveryMode
  failureAlertAccountId: string
  timeoutSeconds: string
}

export interface CronQuickCreateDraft {
  prompt: string
  name: string
  schedulePreset:
    | 'every-morning'
    | 'every-evening'
    | 'hourly'
    | 'weekdays'
    | 'weekly'
    | 'once'
  deliveryPreset: 'notify' | 'silent' | 'isolated'
}

export interface ChannelMeta {
  id: string
  label?: string
}

export interface AgentInfo {
  id: string
  name?: string
}

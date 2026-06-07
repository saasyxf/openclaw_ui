import { onMounted, ref, watch } from 'vue'
import { parseGatewayError } from '../lib/gatewayError'
import {
  cloneJobToForm,
  DEFAULT_CRON_FORM,
  DEFAULT_QUICK_CREATE,
  formToJobPatch,
  hasFormErrors,
  isValidCronJob,
  jobToForm,
  quickCreateToForm,
  validateCronForm,
} from '../lib/cronForm'
import type {
  AgentInfo,
  ChannelMeta,
  CronFormState,
  CronJob,
  CronQuickCreateDraft,
  CronRun,
  CronStatus,
  DeliveryStatus,
  JobsEnabledFilter,
  JobsLastStatusFilter,
  JobsScheduleKindFilter,
  JobsSortBy,
  RunScope,
  RunStatus,
  SortDir,
} from '../types/cron'
import { useGatewayInject } from './gatewayInjection'
import { getGatewayClient, withGatewayClient } from './useGatewayConnection'

const JOBS_LIMIT = 50
const RUNS_LIMIT = 50

function parsePageResult(raw: Record<string, unknown>, items: unknown[]) {
  const total =
    typeof raw.total === 'number' && Number.isFinite(raw.total) ? raw.total : items.length
  const hasMore = raw.hasMore === true
  const nextOffset =
    typeof raw.nextOffset === 'number' && Number.isFinite(raw.nextOffset)
      ? raw.nextOffset
      : null
  return { total, hasMore, nextOffset }
}

function parseJob(item: unknown): CronJob | null {
  if (!item || typeof item !== 'object') return null
  const record = item as Record<string, unknown>
  const id = typeof record.id === 'string' ? record.id : ''
  const name = typeof record.name === 'string' ? record.name : ''
  const schedule = record.schedule as CronJob['schedule'] | undefined
  const payload = record.payload as CronJob['payload'] | undefined
  if (!id || !name || !schedule || !payload) return null
  const job: CronJob = {
    id,
    name,
    enabled: record.enabled !== false,
    schedule,
    sessionTarget: (record.sessionTarget as CronJob['sessionTarget']) ?? 'isolated',
    wakeMode: (record.wakeMode as CronJob['wakeMode']) ?? 'now',
    payload,
    description: typeof record.description === 'string' ? record.description : undefined,
    agentId: typeof record.agentId === 'string' ? record.agentId : undefined,
    sessionKey: typeof record.sessionKey === 'string' ? record.sessionKey : undefined,
    deleteAfterRun: record.deleteAfterRun === true,
    delivery: record.delivery as CronJob['delivery'],
    failureAlert: record.failureAlert as CronJob['failureAlert'],
    state: record.state as CronJob['state'],
  }
  return isValidCronJob(job) ? job : null
}

function parseRun(item: unknown): CronRun | null {
  if (!item || typeof item !== 'object') return null
  const record = item as Record<string, unknown>
  const ts = typeof record.ts === 'number' ? record.ts : Date.now()
  return {
    id: typeof record.id === 'string' ? record.id : undefined,
    jobId: typeof record.jobId === 'string' ? record.jobId : undefined,
    ts,
    status: record.status as RunStatus | undefined,
    deliveryStatus: record.deliveryStatus as DeliveryStatus | undefined,
    summary: typeof record.summary === 'string' ? record.summary : undefined,
    error: typeof record.error === 'string' ? record.error : undefined,
    sessionKey: typeof record.sessionKey === 'string' ? record.sessionKey : undefined,
    runAtMs: typeof record.runAtMs === 'number' ? record.runAtMs : undefined,
    usage: record.usage as CronRun['usage'],
  }
}

export function useCron() {
  const gateway = useGatewayInject()

  const cronStatus = ref<CronStatus | null>(null)
  const jobs = ref<CronJob[]>([])
  const jobsTotal = ref(0)
  const jobsHasMore = ref(false)
  const jobsNextOffset = ref<number | null>(null)
  const jobsLoading = ref(false)
  const jobsLoadingMore = ref(false)
  const jobsQuery = ref('')
  const jobsEnabledFilter = ref<JobsEnabledFilter>('all')
  const jobsScheduleKindFilter = ref<JobsScheduleKindFilter>('all')
  const jobsLastStatusFilter = ref<JobsLastStatusFilter>('all')
  const jobsSortBy = ref<JobsSortBy>('nextRunAtMs')
  const jobsSortDir = ref<SortDir>('asc')

  const runs = ref<CronRun[]>([])
  const runsTotal = ref(0)
  const runsHasMore = ref(false)
  const runsNextOffset = ref<number | null>(null)
  const runsLoading = ref(false)
  const runsLoadingMore = ref(false)
  const runsScope = ref<RunScope>('all')
  const runsJobId = ref<string | null>(null)
  const runsQuery = ref('')
  const runsStatuses = ref<RunStatus[]>([])
  const runsDeliveryStatuses = ref<DeliveryStatus[]>([])
  const runsSortDir = ref<SortDir>('desc')

  const editingJobId = ref<string | null>(null)
  const form = ref<CronFormState>({ ...DEFAULT_CRON_FORM })
  const fieldErrors = ref<Partial<Record<keyof CronFormState, string>>>({})
  const formCollapsed = ref(true)
  const busy = ref(false)
  const error = ref<string | null>(null)

  const quickCreateOpen = ref(false)
  const quickCreateStep = ref<'what' | 'when' | 'how'>('what')
  const quickCreateDraft = ref<CronQuickCreateDraft>({ ...DEFAULT_QUICK_CREATE })

  const channels = ref<string[]>(['last'])
  const channelLabels = ref<Record<string, string>>({})
  const channelMeta = ref<ChannelMeta[]>([])
  const agents = ref<AgentInfo[]>([])

  async function loadStatus() {
    await withGatewayClient(gateway, async (client) => {
      const res = await client.send('cron.status', {})
      cronStatus.value = {
        enabled: res.enabled === true,
        jobs: typeof res.jobs === 'number' ? res.jobs : undefined,
        nextWakeAtMs:
          typeof res.nextWakeAtMs === 'number'
            ? res.nextWakeAtMs
            : res.nextWakeAtMs === null
              ? null
              : undefined,
      }
    })
  }

  async function loadChannels() {
    await withGatewayClient(gateway, async (client) => {
      try {
        const res = await client.send('channels.status', { probe: false, timeoutMs: 8000 })
        const meta = Array.isArray(res.channelMeta)
          ? (res.channelMeta as ChannelMeta[])
          : []
        const order = Array.isArray(res.channelOrder) ? (res.channelOrder as string[]) : []
        channelMeta.value = meta
        channelLabels.value =
          res.channelLabels && typeof res.channelLabels === 'object'
            ? (res.channelLabels as Record<string, string>)
            : {}
        const ids = meta.length > 0 ? meta.map((m) => m.id) : order
        channels.value = ['last', ...ids.filter(Boolean)]
      } catch {
        channels.value = ['last']
      }
    })
  }

  async function loadAgents() {
    await withGatewayClient(gateway, async (client) => {
      try {
        const res = await client.send('agents.list', {})
        const list = Array.isArray(res.agents) ? res.agents : []
        const parsedAgents: AgentInfo[] = []
        for (const item of list) {
          const record = item as Record<string, unknown>
          const id = typeof record.id === 'string' ? record.id : ''
          if (!id) continue
          const identity = record.identity as Record<string, unknown> | undefined
          parsedAgents.push({
            id,
            name:
              (typeof identity?.name === 'string' && identity.name) ||
              (typeof record.name === 'string' ? record.name : undefined),
          })
        }
        agents.value = parsedAgents
      } catch {
        agents.value = []
      }
    })
  }

  async function loadJobs(opts?: { append?: boolean; tableFilters?: boolean }) {
    if (!gateway.isConnected.value) return
    const append = opts?.append === true
    if (append && !jobsHasMore.value) return
    if (jobsLoading.value || jobsLoadingMore.value) return

    if (append) jobsLoadingMore.value = true
    else jobsLoading.value = true
    error.value = null

    try {
      const offset = append ? Math.max(0, jobsNextOffset.value ?? jobs.value.length) : 0
      const enabled =
        jobsEnabledFilter.value === 'all' ? undefined : jobsEnabledFilter.value === 'enabled'
      const res = (await withGatewayClient(gateway, (client) =>
        client.send('cron.list', {
          includeDisabled: jobsEnabledFilter.value === 'all',
          limit: JOBS_LIMIT,
          offset,
          query: jobsQuery.value.trim() || undefined,
          enabled,
          ...(opts?.tableFilters
            ? {
                scheduleKind:
                  jobsScheduleKindFilter.value !== 'all'
                    ? jobsScheduleKindFilter.value
                    : undefined,
                lastRunStatus:
                  jobsLastStatusFilter.value !== 'all' ? jobsLastStatusFilter.value : undefined,
              }
            : {}),
          sortBy: jobsSortBy.value,
          sortDir: jobsSortDir.value,
        }),
      )) as Record<string, unknown> | undefined
      if (!res) return
      const rawJobs = Array.isArray(res.jobs) ? res.jobs : []
      const parsed = rawJobs.map(parseJob).filter((j): j is CronJob => j !== null)
      jobs.value = append ? [...jobs.value, ...parsed] : parsed
      const page = parsePageResult(res, rawJobs)
      jobsTotal.value = Math.max(page.total, jobs.value.length)
      jobsHasMore.value = page.hasMore
      jobsNextOffset.value = page.nextOffset
      if (editingJobId.value && !jobs.value.some((j) => j.id === editingJobId.value)) {
        editingJobId.value = null
        formCollapsed.value = true
      }
    } catch (err) {
      error.value = parseGatewayError(err)
    } finally {
      jobsLoading.value = false
      jobsLoadingMore.value = false
    }
  }

  async function loadRuns(opts?: { append?: boolean }) {
    if (!gateway.isConnected.value) return
    const append = opts?.append === true
    if (runsScope.value === 'job' && !runsJobId.value) {
      runs.value = []
      runsTotal.value = 0
      runsHasMore.value = false
      return
    }
    if (append && !runsHasMore.value) return

    if (append) runsLoadingMore.value = true
    else runsLoading.value = true

    try {
      const offset = append ? Math.max(0, runsNextOffset.value ?? runs.value.length) : 0
      const res = (await withGatewayClient(gateway, (client) =>
        client.send('cron.runs', {
          scope: runsScope.value,
          id: runsScope.value === 'job' ? (runsJobId.value ?? undefined) : undefined,
          limit: RUNS_LIMIT,
          offset,
          statuses: runsStatuses.value.length > 0 ? runsStatuses.value : undefined,
          deliveryStatuses:
            runsDeliveryStatuses.value.length > 0 ? runsDeliveryStatuses.value : undefined,
          query: runsQuery.value.trim() || undefined,
          sortDir: runsSortDir.value,
        }),
      )) as Record<string, unknown> | undefined
      if (!res) return
      const entries = Array.isArray(res.entries) ? res.entries : []
      const parsed = entries.map(parseRun).filter((r): r is CronRun => r !== null)
      runs.value =
        append && (runsScope.value === 'all' || runsJobId.value)
          ? [...runs.value, ...parsed]
          : parsed
      const page = parsePageResult(res, entries)
      runsTotal.value = Math.max(page.total, runs.value.length)
      runsHasMore.value = page.hasMore
      runsNextOffset.value = page.nextOffset
    } catch (err) {
      error.value = parseGatewayError(err)
    } finally {
      runsLoading.value = false
      runsLoadingMore.value = false
    }
  }

  async function refreshAll() {
    await Promise.all([
      loadStatus(),
      loadJobs({ tableFilters: true }),
      loadRuns(),
      loadChannels(),
      loadAgents(),
    ])
  }

  async function withBusy<T>(fn: () => Promise<T>): Promise<T | null> {
    if (busy.value) return null
    busy.value = true
    error.value = null
    try {
      return await fn()
    } catch (err) {
      error.value = parseGatewayError(err)
      return null
    } finally {
      busy.value = false
    }
  }

  function resetForm() {
    editingJobId.value = null
    form.value = { ...DEFAULT_CRON_FORM }
    fieldErrors.value = {}
    formCollapsed.value = true
  }

  function startNewJob() {
    editingJobId.value = null
    form.value = { ...DEFAULT_CRON_FORM }
    fieldErrors.value = {}
    formCollapsed.value = false
  }

  function editJob(job: CronJob) {
    editingJobId.value = job.id
    form.value = jobToForm(job)
    fieldErrors.value = {}
    formCollapsed.value = false
  }

  function cloneJob(job: CronJob) {
    editingJobId.value = null
    form.value = cloneJobToForm(job)
    fieldErrors.value = {}
    formCollapsed.value = false
  }

  function selectJobRuns(jobId: string) {
    runsJobId.value = jobId
    runsScope.value = 'job'
    void loadRuns()
  }

  function updateForm(patch: Partial<CronFormState>) {
    form.value = { ...form.value, ...patch }
    fieldErrors.value = validateCronForm(form.value)
  }

  async function saveJob(): Promise<boolean> {
    const errors = validateCronForm(form.value)
    fieldErrors.value = errors
    if (hasFormErrors(errors)) return false

    const existing = editingJobId.value
      ? jobs.value.find((j) => j.id === editingJobId.value)
      : null
    const patch = formToJobPatch(form.value, existing ?? null)

    const ok = await withBusy(async () => {
      const client = getGatewayClient(gateway)
      if (!client) return false
      if (editingJobId.value) {
        await client.send('cron.update', { id: editingJobId.value, patch })
      } else {
        await client.send('cron.add', patch)
        resetForm()
      }
      await Promise.all([loadJobs({ tableFilters: true }), loadStatus()])
      return true
    })
    return ok === true
  }

  async function toggleJob(job: CronJob, enabled: boolean) {
    await withBusy(async () => {
      const client = getGatewayClient(gateway)
      if (!client) return
      await client.send('cron.update', { id: job.id, patch: { enabled } })
      await Promise.all([loadJobs({ tableFilters: true }), loadStatus()])
    })
  }

  async function runJob(job: CronJob, mode: 'force' | 'due' = 'force') {
    await withBusy(async () => {
      const client = getGatewayClient(gateway)
      if (!client) return
      await client.send('cron.run', { id: job.id, mode })
      runsJobId.value = job.id
      runsScope.value = 'job'
      await loadRuns()
    })
  }

  async function removeJob(job: CronJob) {
    if (!confirm(`确定删除任务「${job.name}」？`)) return
    await withBusy(async () => {
      const client = getGatewayClient(gateway)
      if (!client) return
      await client.send('cron.remove', { id: job.id })
      if (editingJobId.value === job.id) resetForm()
      if (runsJobId.value === job.id) {
        runsJobId.value = null
        runs.value = []
      }
      await Promise.all([loadJobs({ tableFilters: true }), loadStatus()])
    })
  }

  async function submitQuickCreate() {
    form.value = quickCreateToForm(quickCreateDraft.value)
    fieldErrors.value = validateCronForm(form.value)
    quickCreateOpen.value = false
    quickCreateStep.value = 'what'
    quickCreateDraft.value = { ...DEFAULT_QUICK_CREATE }
    formCollapsed.value = false
    const ok = await saveJob()
    if (!ok && hasFormErrors(fieldErrors.value)) {
      error.value = '请完善任务表单后保存'
    }
  }

  function openQuickCreate() {
    quickCreateDraft.value = { ...DEFAULT_QUICK_CREATE }
    quickCreateStep.value = 'what'
    quickCreateOpen.value = true
  }

  function resetJobsFilters() {
    jobsQuery.value = ''
    jobsEnabledFilter.value = 'all'
    jobsScheduleKindFilter.value = 'all'
    jobsLastStatusFilter.value = 'all'
    jobsSortBy.value = 'nextRunAtMs'
    jobsSortDir.value = 'asc'
    void loadJobs({ tableFilters: true })
  }

  function resetRunsFilters() {
    runsQuery.value = ''
    runsStatuses.value = []
    runsDeliveryStatuses.value = []
    runsSortDir.value = 'desc'
    void loadRuns()
  }

  watch(
    () => gateway.isConnected.value,
    (connected) => {
      if (connected) void refreshAll()
      else {
        jobs.value = []
        runs.value = []
        cronStatus.value = null
      }
    },
    { immediate: true },
  )

  onMounted(() => {
    if (gateway.isConnected.value) void refreshAll()
  })

  return {
    cronStatus,
    jobs,
    jobsTotal,
    jobsHasMore,
    jobsLoading,
    jobsLoadingMore,
    jobsQuery,
    jobsEnabledFilter,
    jobsScheduleKindFilter,
    jobsLastStatusFilter,
    jobsSortBy,
    jobsSortDir,
    runs,
    runsTotal,
    runsHasMore,
    runsLoading,
    runsLoadingMore,
    runsScope,
    runsJobId,
    runsQuery,
    runsStatuses,
    runsDeliveryStatuses,
    runsSortDir,
    editingJobId,
    form,
    fieldErrors,
    formCollapsed,
    busy,
    error,
    quickCreateOpen,
    quickCreateStep,
    quickCreateDraft,
    channels,
    channelLabels,
    channelMeta,
    agents,
    refreshAll,
    loadJobs,
    loadRuns,
    resetForm,
    startNewJob,
    editJob,
    cloneJob,
    selectJobRuns,
    updateForm,
    saveJob,
    toggleJob,
    runJob,
    removeJob,
    submitQuickCreate,
    openQuickCreate,
    resetJobsFilters,
    resetRunsFilters,
  }
}

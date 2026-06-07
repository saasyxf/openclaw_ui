import { computed, onMounted, ref, watch } from 'vue'
import {
  clawhubVerdictKey,
  isValidClawHubLink,
  skillCardCacheKey,
} from '../lib/skillFormat'
import type {
  ClawHubSearchResult,
  ClawHubSkillDetail,
  ClawHubSkillSecurityVerdict,
  SkillMessage,
  SkillMessageMap,
  SkillStatusEntry,
  SkillStatusReport,
  SkillsStatusFilter,
} from '../types/skills'
import type { GatewayClient } from '../lib/gateway'
import { parseGatewayError } from '../lib/gatewayError'
import { useGatewayInject } from './gatewayInjection'
import { getGatewayClient, withGatewayClient } from './useGatewayConnection'

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function parseSkillEntry(item: unknown): SkillStatusEntry | null {
  if (!item || typeof item !== 'object') return null
  const record = item as Record<string, unknown>
  const skillKey = typeof record.skillKey === 'string' ? record.skillKey : ''
  const name = typeof record.name === 'string' ? record.name : ''
  if (!skillKey || !name) return null
  return record as unknown as SkillStatusEntry
}

function parseReport(raw: Record<string, unknown>): SkillStatusReport | null {
  if (!Array.isArray(raw.skills)) return null
  const skills = raw.skills
    .map(parseSkillEntry)
    .filter((s): s is SkillStatusEntry => s !== null)
  return {
    workspaceDir: typeof raw.workspaceDir === 'string' ? raw.workspaceDir : '',
    managedSkillsDir: typeof raw.managedSkillsDir === 'string' ? raw.managedSkillsDir : '',
    agentId: typeof raw.agentId === 'string' ? raw.agentId : undefined,
    agentSkillFilter: Array.isArray(raw.agentSkillFilter)
      ? (raw.agentSkillFilter as string[])
      : undefined,
    skills,
  }
}

function setSkillMessage(map: SkillMessageMap, key: string, message: SkillMessage): SkillMessageMap {
  if (!key.trim()) return map
  return { ...map, [key]: message }
}

export function useSkills() {
  const gateway = useGatewayInject()

  const report = ref<SkillStatusReport | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const filter = ref('')
  const statusFilter = ref<SkillsStatusFilter>('all')
  const busyKey = ref<string | null>(null)
  const skillEdits = ref<Record<string, string>>({})
  const skillMessages = ref<SkillMessageMap>({})
  const selectedSkillKey = ref<string | null>(null)
  const rightTab = ref<'detail' | 'clawhub'>('detail')

  const clawhubQuery = ref('')
  const clawhubResults = ref<ClawHubSearchResult[] | null>(null)
  const clawhubSearchLoading = ref(false)
  const clawhubSearchError = ref<string | null>(null)
  const clawhubDetail = ref<ClawHubSkillDetail | null>(null)
  const clawhubDetailSlug = ref<string | null>(null)
  const clawhubDetailLoading = ref(false)
  const clawhubDetailError = ref<string | null>(null)
  const clawhubInstallSlug = ref<string | null>(null)
  const clawhubInstallMessage = ref<{ kind: 'success' | 'error'; text: string } | null>(null)

  const clawhubVerdicts = ref<Record<string, ClawHubSkillSecurityVerdict>>({})
  const clawhubVerdictsLoading = ref(false)
  const clawhubVerdictsError = ref<string | null>(null)

  const skillCardContents = ref<Record<string, string>>({})
  const skillCardContentKeys = ref<Record<string, string>>({})
  const skillCardLoadingKey = ref<string | null>(null)
  const skillCardErrors = ref<Record<string, string>>({})

  const selectedSkill = computed(() =>
    report.value?.skills.find((s) => s.skillKey === selectedSkillKey.value) ?? null,
  )

  const stats = computed(() => {
    const skills = report.value?.skills ?? []
    return {
      total: skills.length,
      ready: skills.filter((s) => s.eligible).length,
      missing: skills.filter((s) => !s.eligible && !s.disabled && !s.blockedByAllowlist).length,
      disabled: skills.filter((s) => s.disabled).length,
    }
  })

  function pruneSkillCardState(nextReport: SkillStatusReport) {
    const cacheKeys = new Map(
      nextReport.skills
        .map((skill) => [skill.skillKey, skillCardCacheKey(skill)] as const)
        .filter((entry): entry is readonly [string, string] => entry[1] !== undefined),
    )
    skillCardContents.value = Object.fromEntries(
      Object.entries(skillCardContents.value).filter(
        ([key]) => skillCardContentKeys.value[key] === cacheKeys.get(key),
      ),
    )
    skillCardContentKeys.value = Object.fromEntries(
      Object.entries(skillCardContentKeys.value).filter(
        ([key, value]) => value === cacheKeys.get(key),
      ),
    )
    skillCardErrors.value = Object.fromEntries(
      Object.entries(skillCardErrors.value).filter(([key]) => cacheKeys.has(key)),
    )
    if (skillCardLoadingKey.value && !cacheKeys.has(skillCardLoadingKey.value)) {
      skillCardLoadingKey.value = null
    }
  }

  function currentSkillCardCacheKey(skillKey: string): string | undefined {
    const skill = report.value?.skills.find((entry) => entry.skillKey === skillKey)
    return skill ? skillCardCacheKey(skill) : undefined
  }

  async function loadSecurityVerdicts(nextReport: SkillStatusReport) {
    const hasLinked = nextReport.skills.some((skill) => isValidClawHubLink(skill.clawhub))
    if (!hasLinked) {
      clawhubVerdicts.value = {}
      clawhubVerdictsLoading.value = false
      clawhubVerdictsError.value = null
      return
    }
    clawhubVerdictsLoading.value = true
    clawhubVerdictsError.value = null
    try {
      const res = await withGatewayClient(gateway, (client) =>
        client.send('skills.securityVerdicts', {}),
      )
      const items = Array.isArray(res?.items)
        ? (res.items as ClawHubSkillSecurityVerdict[])
        : []
      clawhubVerdicts.value = Object.fromEntries(
        items.map((item) => [
          clawhubVerdictKey({
            registry: item.registry,
            slug: item.requestedSlug,
            version: item.requestedVersion,
          }),
          item,
        ]),
      )
    } catch (err) {
      clawhubVerdicts.value = {}
      clawhubVerdictsError.value = getErrorMessage(err)
    } finally {
      clawhubVerdictsLoading.value = false
    }
  }

  async function loadSkills(options?: { clearMessages?: boolean }) {
    if (!gateway.isConnected.value || loading.value) return
    if (options?.clearMessages && Object.keys(skillMessages.value).length > 0) {
      skillMessages.value = {}
    }
    loading.value = true
    error.value = null
    try {
      const res = await withGatewayClient(gateway, (client) => client.send('skills.status', {}))
      if (!res) return
      const parsed = parseReport(res)
      if (!parsed) return
      report.value = parsed
      pruneSkillCardState(parsed)
      void loadSecurityVerdicts(parsed)
      if (
        selectedSkillKey.value &&
        !parsed.skills.some((s) => s.skillKey === selectedSkillKey.value)
      ) {
        selectedSkillKey.value = null
      }
    } catch (err) {
      error.value = getErrorMessage(err)
    } finally {
      loading.value = false
    }
  }

  async function runSkillMutation(
    skillKey: string,
    run: (client: GatewayClient) => Promise<SkillMessage>,
  ) {
    const client = getGatewayClient(gateway)
    if (!client) return

    busyKey.value = skillKey
    error.value = null
    try {
      const message = await run(client)
      await loadSkills()
      skillMessages.value = setSkillMessage(skillMessages.value, skillKey, message)
    } catch (err) {
      const message = parseGatewayError(err)
      error.value = message
      skillMessages.value = setSkillMessage(skillMessages.value, skillKey, {
        kind: 'error',
        message,
      })
    } finally {
      busyKey.value = null
    }
  }

  async function toggleEnabled(skillKey: string, enabled: boolean) {
    await runSkillMutation(skillKey, async (client) => {
      await client.send('skills.update', { skillKey, enabled })
      return {
        kind: 'success',
        message: '',
      }
    })
  }

  async function saveApiKey(skillKey: string) {
    await runSkillMutation(skillKey, async (client) => {
      const apiKey = skillEdits.value[skillKey] ?? ''
      await client.send('skills.update', { skillKey, apiKey })
      return {
        kind: 'success',
        message: `API Key 已保存（skills.entries.${skillKey}）`,
      }
    })
  }

  async function installDependency(skillKey: string, name: string, installId: string) {
    await runSkillMutation(skillKey, async (client) => {
      const result = await client.send('skills.install', {
        name,
        installId,
        timeoutMs: 120000,
      })
      return {
        kind: 'success',
        message: typeof result?.message === 'string' ? result.message : '安装完成',
      }
    })
  }

  function updateSkillEdit(skillKey: string, value: string) {
    skillEdits.value = { ...skillEdits.value, [skillKey]: value }
  }

  function selectSkill(skillKey: string) {
    selectedSkillKey.value = skillKey
    rightTab.value = 'detail'
  }

  async function loadSkillCard(skillKey: string) {
    if (
      !gateway.isConnected.value ||
      skillCardLoadingKey.value === skillKey ||
      (skillCardContents.value[skillKey] !== undefined &&
        skillCardContentKeys.value[skillKey] === currentSkillCardCacheKey(skillKey))
    ) {
      return
    }
    const cacheKey = currentSkillCardCacheKey(skillKey)
    if (!cacheKey) return
    skillCardLoadingKey.value = skillKey
    const { [skillKey]: _prev, ...rest } = skillCardErrors.value
    skillCardErrors.value = rest
    try {
      const response = await withGatewayClient(gateway, (client) =>
        client.send('skills.skillCard', { skillKey }),
      )
      if (
        response?.skillKey === skillKey &&
        typeof response.content === 'string' &&
        currentSkillCardCacheKey(skillKey) === cacheKey
      ) {
        skillCardContents.value = { ...skillCardContents.value, [skillKey]: response.content }
        skillCardContentKeys.value = { ...skillCardContentKeys.value, [skillKey]: cacheKey }
      }
    } catch (err) {
      skillCardErrors.value = {
        ...skillCardErrors.value,
        [skillKey]: getErrorMessage(err),
      }
    } finally {
      if (skillCardLoadingKey.value === skillKey) {
        skillCardLoadingKey.value = null
      }
    }
  }

  let searchTimer: ReturnType<typeof setTimeout> | null = null

  function setClawHubQuery(query: string) {
    clawhubQuery.value = query
    clawhubInstallMessage.value = null
    clawhubResults.value = null
    clawhubSearchError.value = null
    clawhubSearchLoading.value = false
    if (searchTimer) clearTimeout(searchTimer)
    if (!query.trim()) return
    searchTimer = setTimeout(() => {
      void searchClawHub(query)
    }, 300)
  }

  async function searchClawHub(query: string) {
    if (!gateway.isConnected.value) return
    if (!query.trim()) {
      clawhubResults.value = null
      clawhubSearchError.value = null
      clawhubSearchLoading.value = false
      return
    }
    const currentQuery = query
    clawhubResults.value = null
    clawhubSearchLoading.value = true
    clawhubSearchError.value = null
    try {
      const res = await withGatewayClient(gateway, (client) =>
        client.send('skills.search', { query: currentQuery, limit: 20 }),
      )
      if (currentQuery !== clawhubQuery.value) return
      const results = Array.isArray(res?.results) ? (res.results as ClawHubSearchResult[]) : []
      clawhubResults.value = results
    } catch (err) {
      if (currentQuery !== clawhubQuery.value) return
      clawhubSearchError.value = getErrorMessage(err)
    } finally {
      if (currentQuery === clawhubQuery.value) {
        clawhubSearchLoading.value = false
      }
    }
  }

  async function loadClawHubDetail(slug: string) {
    if (!gateway.isConnected.value) return
    clawhubDetailSlug.value = slug
    clawhubDetailLoading.value = true
    clawhubDetailError.value = null
    clawhubDetail.value = null
    const currentSlug = slug
    try {
      const res = await withGatewayClient(gateway, (client) =>
        client.send('skills.detail', { slug: currentSlug }),
      )
      if (currentSlug !== clawhubDetailSlug.value) return
      clawhubDetail.value = (res as ClawHubSkillDetail) ?? null
    } catch (err) {
      if (currentSlug !== clawhubDetailSlug.value) return
      clawhubDetailError.value = getErrorMessage(err)
    } finally {
      if (currentSlug === clawhubDetailSlug.value) {
        clawhubDetailLoading.value = false
      }
    }
  }

  function closeClawHubDetail() {
    clawhubDetailSlug.value = null
    clawhubDetail.value = null
    clawhubDetailError.value = null
    clawhubDetailLoading.value = false
  }

  async function installFromClawHub(slug: string) {
    if (!gateway.isConnected.value) return
    clawhubInstallSlug.value = slug
    clawhubInstallMessage.value = null
    try {
      await withGatewayClient(gateway, (client) =>
        client.send('skills.install', { source: 'clawhub', slug }),
      )
      await loadSkills()
      clawhubInstallMessage.value = { kind: 'success', text: `已安装 ${slug}` }
    } catch (err) {
      clawhubInstallMessage.value = { kind: 'error', text: getErrorMessage(err) }
    } finally {
      clawhubInstallSlug.value = null
    }
  }

  watch(
    () => gateway.isConnected.value,
    (connected) => {
      if (connected) void loadSkills()
    },
  )

  onMounted(() => {
    if (gateway.isConnected.value) void loadSkills()
  })

  return {
    report,
    loading,
    error,
    filter,
    statusFilter,
    busyKey,
    skillEdits,
    skillMessages,
    selectedSkillKey,
    selectedSkill,
    rightTab,
    stats,
    clawhubQuery,
    clawhubResults,
    clawhubSearchLoading,
    clawhubSearchError,
    clawhubDetail,
    clawhubDetailSlug,
    clawhubDetailLoading,
    clawhubDetailError,
    clawhubInstallSlug,
    clawhubInstallMessage,
    clawhubVerdicts,
    clawhubVerdictsLoading,
    clawhubVerdictsError,
    skillCardContents,
    skillCardLoadingKey,
    skillCardErrors,
    loadSkills,
    toggleEnabled,
    saveApiKey,
    installDependency,
    updateSkillEdit,
    selectSkill,
    loadSkillCard,
    setClawHubQuery,
    loadClawHubDetail,
    closeClawHubDetail,
    installFromClawHub,
  }
}

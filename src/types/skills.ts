export type SkillsStatusFilter = 'all' | 'ready' | 'missing' | 'disabled'

export type SkillsStatusConfigCheck = {
  path: string
  satisfied: boolean
}

export type SkillInstallOption = {
  id: string
  kind: 'brew' | 'node' | 'go' | 'uv' | 'download'
  label: string
  bins: string[]
}

export type SkillClawHubLink =
  | {
      status: 'linked'
      valid: true
      registry: string
      slug: string
      installedVersion: string
      installedAt: number
      originPath?: string
      lockPath?: string
    }
  | {
      status: 'invalid'
      valid: false
      reason: string
      registry?: string
      slug?: string
      installedVersion?: string
      installedAt?: number
      originPath?: string
      lockPath?: string
    }

export type SkillCardStatus = {
  present: true
  path: string
  sizeBytes: number
}

export type SkillStatusEntry = {
  name: string
  description: string
  source: string
  filePath: string
  baseDir: string
  skillKey: string
  bundled?: boolean
  primaryEnv?: string
  emoji?: string
  homepage?: string
  always: boolean
  disabled: boolean
  blockedByAllowlist: boolean
  blockedByAgentFilter?: boolean
  eligible: boolean
  requirements: {
    anyBins?: string[]
    bins: string[]
    env: string[]
    config: string[]
    os: string[]
  }
  missing: {
    bins: string[]
    env: string[]
    config: string[]
    os: string[]
  }
  configChecks: SkillsStatusConfigCheck[]
  install: SkillInstallOption[]
  clawhub?: SkillClawHubLink
  skillCard?: SkillCardStatus
}

export type SkillStatusReport = {
  workspaceDir: string
  managedSkillsDir: string
  agentId?: string
  agentSkillFilter?: string[]
  skills: SkillStatusEntry[]
}

export type ClawHubSearchResult = {
  score: number
  slug: string
  displayName: string
  summary?: string
  version?: string
  updatedAt?: number
}

export type ClawHubSkillDetail = {
  skill: {
    slug: string
    displayName: string
    summary?: string
    tags?: Record<string, string>
    createdAt: number
    updatedAt: number
  } | null
  latestVersion?: {
    version: string
    createdAt: number
    changelog?: string
  } | null
  metadata?: {
    os?: string[] | null
    systems?: string[] | null
  } | null
  owner?: {
    handle?: string | null
    displayName?: string | null
    image?: string | null
  } | null
}

export type ClawHubSkillSecurityVerdict = {
  registry: string
  ok: boolean
  decision: string
  reasons: string[]
  requestedSlug: string
  requestedVersion: string
  slug?: string | null
  version?: string | null
  displayName?: string | null
  publisherHandle?: string | null
  publisherDisplayName?: string | null
  createdAt?: number | null
  checkedAt?: number | null
  skillUrl?: string | null
  securityAuditUrl?: string | null
  securityStatus?: string | null
  securityPassed?: boolean | null
  error?: {
    code?: string
    message?: string
  }
}

export type SkillMessage = {
  kind: 'success' | 'error'
  message: string
}

export type SkillMessageMap = Record<string, SkillMessage>

import type { SkillStatusEntry, SkillsStatusFilter } from '../types/skills'

export function skillStatusLabel(skill: SkillStatusEntry): string {
  if (skill.disabled) return '已禁用'
  if (skill.blockedByAllowlist) return '白名单限制'
  if (skill.blockedByAgentFilter) return 'Agent 过滤'
  if (skill.eligible) return '就绪'
  return '缺失依赖'
}

export function skillStatusClass(skill: SkillStatusEntry): string {
  if (skill.disabled) return 'text-on-surface-variant border-on-surface-variant/30 bg-white/5'
  if (skill.blockedByAllowlist || skill.blockedByAgentFilter) {
    return 'text-amber-400 border-amber-400/30 bg-amber-400/10'
  }
  if (skill.eligible) return 'text-green-400 border-green-400/30 bg-green-400/10'
  return 'text-red-400 border-red-400/30 bg-red-400/10'
}

export function matchesStatusFilter(skill: SkillStatusEntry, filter: SkillsStatusFilter): boolean {
  switch (filter) {
    case 'ready':
      return skill.eligible
    case 'missing':
      return !skill.eligible && !skill.disabled && !skill.blockedByAllowlist
    case 'disabled':
      return skill.disabled
    default:
      return true
  }
}

export function matchesTextFilter(skill: SkillStatusEntry, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return (
    skill.name.toLowerCase().includes(q) ||
    skill.skillKey.toLowerCase().includes(q) ||
    skill.description.toLowerCase().includes(q) ||
    skill.source.toLowerCase().includes(q)
  )
}

export function filterSkills(
  skills: SkillStatusEntry[],
  query: string,
  statusFilter: SkillsStatusFilter,
): SkillStatusEntry[] {
  return skills.filter(
    (skill) => matchesTextFilter(skill, query) && matchesStatusFilter(skill, statusFilter),
  )
}

export function formatMissingRequirements(skill: SkillStatusEntry): string[] {
  const items: string[] = []
  for (const bin of skill.missing.bins) items.push(`二进制: ${bin}`)
  for (const env of skill.missing.env) items.push(`环境变量: ${env}`)
  for (const cfg of skill.missing.config) items.push(`配置: ${cfg}`)
  for (const os of skill.missing.os) items.push(`系统: ${os}`)
  return items
}

export function clawhubVerdictKey(target: {
  registry: string
  slug: string
  version: string
}): string {
  return `${target.registry}\0${target.slug}\0${target.version}`
}

export function isValidClawHubLink(
  link: SkillStatusEntry['clawhub'],
): link is Extract<NonNullable<SkillStatusEntry['clawhub']>, { status: 'linked'; valid: true }> {
  return Boolean(link && link.status === 'linked' && link.valid)
}

export function canToggleSkill(skill: SkillStatusEntry): boolean {
  return !skill.always
}

export function skillCardCacheKey(skill: SkillStatusEntry): string | undefined {
  if (!skill.skillCard?.present) return undefined
  const installedVersion =
    skill.clawhub?.status === 'linked' && skill.clawhub.valid
      ? skill.clawhub.installedVersion
      : ''
  return `${skill.skillCard.path}\0${skill.skillCard.sizeBytes}\0${installedVersion}`
}

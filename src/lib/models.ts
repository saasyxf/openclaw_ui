import type { ModelCatalogItem, ModelOption } from '../types/chat'

export function qualifyModelId(id: string, provider?: string): string {
  const trimmed = id.trim()
  if (!trimmed) return ''
  const prov = provider?.trim()
  if (!prov) return trimmed
  const prefix = `${prov.toLowerCase()}/`
  return trimmed.toLowerCase().startsWith(prefix) ? trimmed : `${prov}/${trimmed}`
}

function catalogItemKey(item: ModelCatalogItem): string {
  return qualifyModelId(item.id, item.provider).trim().toLowerCase()
}

function catalogItemLabel(item: ModelCatalogItem): string {
  return item.alias?.trim() || item.name?.trim() || item.id
}

function findInCatalog(value: string, catalog: ModelCatalogItem[]): ModelCatalogItem | undefined {
  const needle = value.trim().toLowerCase()
  if (!needle) return undefined
  return catalog.find((item) => catalogItemKey(item) === needle)
}

export function formatModelDisplay(
  value: string,
  catalog: ModelCatalogItem[],
): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  const match = findInCatalog(trimmed, catalog)
  if (match) return catalogItemLabel(match)
  const slash = trimmed.indexOf('/')
  if (slash > 0) {
    return `${trimmed.slice(slash + 1)} · ${trimmed.slice(0, slash)}`
  }
  return trimmed
}

export function resolveSessionModel(
  model?: string,
  modelProvider?: string,
  catalog: ModelCatalogItem[] = [],
): string {
  if (typeof model !== 'string') return ''
  const trimmed = model.trim()
  if (!trimmed) return ''
  if (trimmed.includes('/')) {
    return findInCatalog(trimmed, catalog) ? trimmed : trimmed
  }
  const provider = modelProvider?.trim()
  if (!provider) {
    const byId = catalog.find((item) => item.id.trim().toLowerCase() === trimmed.toLowerCase())
    return byId ? qualifyModelId(byId.id, byId.provider) : trimmed
  }
  return qualifyModelId(trimmed, provider)
}

export function buildModelOptions(
  catalog: ModelCatalogItem[],
  currentValue?: string,
  defaultModel?: string,
): ModelOption[] {
  const seen = new Set<string>()
  const options: ModelOption[] = []

  const add = (value: string, label?: string) => {
    const key = value.trim().toLowerCase()
    if (!key || seen.has(key)) return
    seen.add(key)
    options.push({ value, label: label ?? formatModelDisplay(value, catalog) })
  }

  for (const item of catalog) {
    add(qualifyModelId(item.id, item.provider), catalogItemLabel(item))
  }
  if (currentValue) add(currentValue)
  if (defaultModel) add(defaultModel)

  return options
}

export function parseModelCatalog(raw: unknown): ModelCatalogItem[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const record = item as Record<string, unknown>
    const id = typeof record.id === 'string' ? record.id.trim() : ''
    if (!id) return []
    return [{
      id,
      provider: typeof record.provider === 'string' ? record.provider : undefined,
      name: typeof record.name === 'string' ? record.name : undefined,
      alias: typeof record.alias === 'string' ? record.alias : undefined,
    }]
  })
}

import { computed, onUnmounted, ref, watch } from 'vue'
import { parseGatewayError } from '../lib/gatewayError'
import { parseHistoryMessages } from '../lib/historyParser'
import {
  extractAgentId,
  sessionKeyFromLocation,
  setSessionInUrl,
} from '../lib/sessionKey'
import {
  extractTextFromMessage,
  extractThinking,
  type ChatPayloadMessage,
} from '../lib/messageExtract'
import {
  toGatewayAttachments,
  type PendingAttachment,
} from '../lib/attachments'
import { genIdempotencyKey } from '../lib/utils'
import type {
  AgentIdentity,
  ChatMessage,
  ContextUsage,
  MessageBlock,
  SessionInfo,
} from '../types/chat'
import { useGatewayInject, type GatewayConnection } from './gatewayInjection'
import { getGatewayClient } from './useGatewayConnection'

function isStopCommand(text: string): boolean {
  const n = text.trim().toLowerCase()
  return n === '/stop' || n === 'stop' || n === 'esc' || n === 'abort' || n === 'exit'
}

function isNewSessionCommand(text: string): boolean {
  const n = text.trim().toLowerCase()
  return n === '/new' || n === '/reset' || n.startsWith('/new ') || n.startsWith('/reset ')
}

export function useGateway(connection?: GatewayConnection) {
  const gateway = connection ?? useGatewayInject()

  const activeSessionKey = ref(sessionKeyFromLocation())
  const messages = ref<ChatMessage[]>([])
  const sessions = ref<SessionInfo[]>([])
  const sessionDefaults = ref<{ contextTokens?: number }>({})
  const gatewaySessionId = ref<string | null>(null)
  const agentIdentity = ref<AgentIdentity | null>(null)
  const isGenerating = ref(false)
  const isLoadingHistory = ref(false)

  let currentRunId: string | null = null
  let removeEventHandler: (() => void) | null = null

  const activeSession = computed(
    () => sessions.value.find((s) => s.key === activeSessionKey.value) ?? null,
  )

  const contextUsage = computed<ContextUsage | null>(() => {
    const session = activeSession.value
    const used = session?.totalTokens
    const limit = session?.contextTokens ?? sessionDefaults.value.contextTokens
    if (typeof used !== 'number' || !limit || limit <= 0) return null
    const pct = Math.min(Math.round((used / limit) * 100), 100)
    return {
      pct,
      used,
      limit,
      detail: `${formatCompact(used)} / ${formatCompact(limit)}`,
    }
  })

  const assistantName = computed(
    () => agentIdentity.value?.name || activeSession.value?.agentId || 'Assistant',
  )

  const currentModel = computed(() => activeSession.value?.model ?? '')

  function formatCompact(n: number): string {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
    if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
    return String(Math.round(n))
  }

  async function loadAgentIdentity(key: string) {
    const client = gateway.clientRef.value
    if (!client?.isConnected) return
    try {
      const res = await client.send('agent.identity.get', { sessionKey: key })
      agentIdentity.value = {
        name: typeof res.name === 'string' ? res.name : undefined,
        emoji: typeof res.emoji === 'string' ? res.emoji : undefined,
        avatar: typeof res.avatar === 'string' ? res.avatar : undefined,
        agentId: typeof res.agentId === 'string' ? res.agentId : undefined,
      }
    } catch {
      agentIdentity.value = null
    }
  }

  async function loadHistory(key: string) {
    const client = gateway.clientRef.value
    if (!client?.isConnected) return
    isLoadingHistory.value = true
    try {
      const res = await client.send('chat.history', {
        sessionKey: key,
        limit: 200,
        maxChars: 500000,
      })

      const sid =
        (typeof res.sessionId === 'string' && res.sessionId) ||
        (typeof (res.sessionInfo as Record<string, unknown> | undefined)?.sessionId === 'string'
          ? ((res.sessionInfo as Record<string, unknown>).sessionId as string)
          : null)
      gatewaySessionId.value = sid

      const raw = res.messages
      if (Array.isArray(raw)) {
        messages.value = parseHistoryMessages(raw)
      }
    } catch (err) {
      gateway.connectError.value = parseGatewayError(err)
    } finally {
      isLoadingHistory.value = false
    }
  }

  async function loadSessions() {
    const client = gateway.clientRef.value
    if (!client?.isConnected) return
    try {
      const res = await client.send('sessions.list', {
        limit: 50,
        includeGlobal: true,
        includeUnknown: true,
      })
      if (res.defaults && typeof res.defaults === 'object') {
        const defaults = res.defaults as Record<string, unknown>
        sessionDefaults.value = {
          contextTokens:
            typeof defaults.contextTokens === 'number' ? defaults.contextTokens : undefined,
        }
      }
      const list = res.sessions
      if (!Array.isArray(list)) return
      sessions.value = list.map((item) => {
        const record = item as Record<string, unknown>
        return {
          key: String(record.key ?? record.sessionKey ?? ''),
          label: String(
            record.label ?? record.displayName ?? record.subject ?? record.key ?? '',
          ),
          updatedAt: typeof record.updatedAt === 'number' ? record.updatedAt : undefined,
          model: typeof record.model === 'string' ? record.model : undefined,
          agentId: typeof record.agentId === 'string' ? record.agentId : undefined,
          totalTokens: typeof record.totalTokens === 'number' ? record.totalTokens : undefined,
          contextTokens:
            typeof record.contextTokens === 'number' ? record.contextTokens : undefined,
          hasActiveRun: record.hasActiveRun === true || record.status === 'running',
        }
      })
    } catch {
      /* optional */
    }
  }

  function handleAgentEvent(payload: Record<string, unknown>) {
    if (payload.stream !== 'tool') return
    const data = (payload.data ?? {}) as Record<string, unknown>
    const phase = data.phase as string | undefined
    const toolCallId = data.toolCallId as string | undefined
    const name = (data.name as string) || 'tool'
    if (!toolCallId) return

    messages.value = (() => {
      const list = [...messages.value]
      const last = list[list.length - 1]
      if (!last || last.role !== 'assistant' || !last.isStreaming) return list
      const blocks = [...(last.blocks ?? [])]
      if (phase === 'start') {
        blocks.push({
          type: 'tool_use',
          name,
          input: (data.args as Record<string, unknown>) ?? {},
          id: toolCallId,
        })
      } else if (phase === 'result') {
        const raw = data.result
        const content =
          typeof raw === 'string' ? raw : JSON.stringify(raw ?? {}, null, 2)
        blocks.push({
          type: 'tool_result',
          content: content.slice(0, 2000),
          toolUseId: toolCallId,
          name,
        })
      }
      list[list.length - 1] = { ...last, blocks }
      return list
    })()
  }

  function handleChatEvent(payload: Record<string, unknown>) {
    const state = payload.state as string | undefined
    const runId = payload.runId as string | undefined
    const message = payload.message as ChatPayloadMessage | undefined
    const errorMessage = payload.errorMessage as string | undefined
    const evtSession = payload.sessionKey as string | undefined
    const deltaText = typeof payload.deltaText === 'string' ? payload.deltaText : ''
    const replace = payload.replace === true

    if (evtSession && evtSession !== activeSessionKey.value) return

    if (state === 'delta') {
      const cumulative = extractTextFromMessage(message)
      const thinking = extractThinking(message)
      const text = replace && deltaText ? deltaText : cumulative || deltaText
      currentRunId = runId ?? currentRunId
      isGenerating.value = true

      messages.value = (() => {
        const list = [...messages.value]
        const last = list[list.length - 1]
        const toolBlocks =
          last?.role === 'assistant' && last.isStreaming && last.runId === runId
            ? (last.blocks ?? []).filter((b) => b.type === 'tool_use' || b.type === 'tool_result')
            : []

        const blocks: MessageBlock[] = []
        if (thinking) blocks.push({ type: 'thinking', text: thinking })
        blocks.push(...toolBlocks)
        blocks.push({ type: 'text', text })

        if (last?.role === 'assistant' && last.isStreaming && last.runId === runId) {
          list[list.length - 1] = { ...last, content: text, blocks }
          return list
        }

        list.push({
          id: `${runId ?? 'stream'}-${Date.now()}`,
          role: 'assistant',
          content: text,
          timestamp: Date.now(),
          isStreaming: true,
          runId,
          blocks,
        })
        return list
      })()
      return
    }

    if (state === 'final') {
      currentRunId = null
      isGenerating.value = false
      void loadHistory(activeSessionKey.value)
      void loadSessions()
      return
    }

    if (state === 'error') {
      currentRunId = null
      isGenerating.value = false
      messages.value = [
        ...messages.value.filter((m) => !m.isStreaming),
        {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: `错误：${errorMessage ?? '未知错误'}`,
          timestamp: Date.now(),
        },
      ]
      return
    }

    if (state === 'aborted') {
      currentRunId = null
      isGenerating.value = false
      messages.value = messages.value.map((m) =>
        m.isStreaming ? { ...m, isStreaming: false } : m,
      )
    }
  }

  function bindClientEvents() {
    removeEventHandler?.()
    const client = gateway.clientRef.value
    if (!client) return
    removeEventHandler = client.onEvent((event, payload) => {
      if (event === 'chat') handleChatEvent(payload)
      if (event === 'agent') handleAgentEvent(payload)
    })
  }

  function onConnected() {
    void loadSessions()
    void loadHistory(activeSessionKey.value)
    void loadAgentIdentity(activeSessionKey.value)
    bindClientEvents()
  }

  watch(
    () => gateway.clientRef.value,
    (client) => {
      if (client?.isConnected) onConnected()
    },
    { immediate: true },
  )

  watch(
    () => gateway.status.value,
    (next, prev) => {
      if (next === 'connected' && prev !== 'connected') onConnected()
      if (next === 'disconnected') isGenerating.value = false
    },
  )

  function switchSession(key: string) {
    activeSessionKey.value = key
    setSessionInUrl(key)
    messages.value = []
    gatewaySessionId.value = null
    if (gateway.clientRef.value?.isConnected) {
      void loadHistory(key)
      void loadAgentIdentity(key)
    }
  }

  async function createSession() {
    const client = gateway.clientRef.value
    if (!client?.isConnected) return
    const agentId = extractAgentId(activeSessionKey.value) ?? 'main'
    const fallback = `agent:${agentId}:webchat-${Date.now()}`
    try {
      const res = await client.send('sessions.create', { channel: 'webchat', agentId })
      const key =
        (typeof res.key === 'string' && res.key) ||
        (typeof res.sessionKey === 'string' && res.sessionKey) ||
        fallback
      switchSession(key)
      await loadSessions()
    } catch {
      switchSession(fallback)
    }
  }

  async function sendMessage(text: string, pendingAttachments: PendingAttachment[] = []) {
    const trimmed = text.trim()
    const gatewayAttachments = toGatewayAttachments(pendingAttachments)
    if (!trimmed && gatewayAttachments.length === 0) return

    if (isStopCommand(trimmed)) {
      await abort()
      return
    }
    if (isNewSessionCommand(trimmed)) {
      await createSession()
      return
    }

    const client = getGatewayClient(gateway)
    if (!client) return

    const key = activeSessionKey.value
    const agentId = extractAgentId(key)
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed || (gatewayAttachments.length ? `已发送 ${gatewayAttachments.length} 个附件` : ''),
      timestamp: Date.now(),
      attachments: pendingAttachments.map((item) => ({
        url: item.previewUrl ?? item.dataUrl,
        fileName: item.fileName,
        mimeType: item.mimeType,
        kind: item.kind,
      })),
    }
    messages.value = [...messages.value, userMsg]
    isGenerating.value = true

    try {
      await client.send('chat.send', {
        sessionKey: key,
        message: trimmed,
        deliver: false,
        idempotencyKey: genIdempotencyKey(),
        ...(agentId ? { agentId } : {}),
        ...(gatewaySessionId.value ? { sessionId: gatewaySessionId.value } : {}),
        ...(gatewayAttachments.length ? { attachments: gatewayAttachments } : {}),
      })
    } catch (err) {
      isGenerating.value = false
      gateway.connectError.value = parseGatewayError(err)
      messages.value = messages.value.filter((m) => m.id !== userMsg.id)
    }
  }

  async function abort() {
    const client = gateway.clientRef.value
    if (!client?.isConnected) return
    try {
      await client.send('chat.abort', { sessionKey: activeSessionKey.value })
    } catch {
      /* ignore */
    }
    isGenerating.value = false
  }

  watch(
    () => sessionKeyFromLocation(),
    (key) => {
      if (key !== activeSessionKey.value) switchSession(key)
    },
  )

  onUnmounted(() => {
    removeEventHandler?.()
  })

  return {
    status: gateway.status,
    isConnected: gateway.isConnected,
    isPairing: gateway.isPairing,
    isConnecting: gateway.isConnecting,
    activeSessionKey,
    activeSession,
    messages,
    sessions,
    contextUsage,
    assistantName,
    currentModel,
    isGenerating,
    isLoadingHistory,
    connectError: gateway.connectError,
    showSettings: gateway.showSettings,
    credentials: gateway.credentials,
    connect: gateway.connect,
    sendMessage,
    abort,
    switchSession,
    createSession,
    openSettings: gateway.openSettings,
    loadSessions,
  }
}

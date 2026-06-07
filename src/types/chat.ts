import type { MessageAttachment } from '../lib/attachments'

export type MessageRole = 'user' | 'assistant' | 'system'

export type MessageBlock =
  | { type: 'text'; text: string }
  | { type: 'thinking'; text: string }
  | { type: 'tool_use'; name: string; input: Record<string, unknown>; id?: string }
  | { type: 'tool_result'; content: string; toolUseId?: string; name?: string }

export interface ChatMessage {
  id: string
  role: MessageRole
  content: string
  timestamp: number
  blocks?: MessageBlock[]
  attachments?: MessageAttachment[]
  isStreaming?: boolean
  runId?: string
}

export type GatewayStatus = 'disconnected' | 'connecting' | 'connected' | 'pairing'

export interface SessionInfo {
  key: string
  label: string
  updatedAt?: number
  model?: string
  agentId?: string
  totalTokens?: number
  contextTokens?: number
  hasActiveRun?: boolean
}

export interface GatewayCredentials {
  wsUrl: string
  token: string
  authMode: 'token' | 'password'
}

export interface ContextUsage {
  pct: number
  used: number
  limit: number
  detail: string
}

export interface AgentIdentity {
  name?: string
  emoji?: string
  avatar?: string
  agentId?: string
}

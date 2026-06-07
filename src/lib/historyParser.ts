import type { MessageAttachment } from './attachments'
import type { ChatMessage, MessageBlock } from '../types/chat'
import { extractText } from './messageExtract'

function parseContentBlock(block: Record<string, unknown>): MessageBlock | null {
  const type = block.type
  if (type === 'text') {
    const text = typeof block.text === 'string' ? block.text : ''
    return text ? { type: 'text', text } : null
  }
  if (type === 'thinking') {
    const text =
      (typeof block.thinking === 'string' ? block.thinking : '') ||
      (typeof block.text === 'string' ? block.text : '')
    return text ? { type: 'thinking', text } : null
  }
  if (type === 'tool_use' || type === 'toolCall') {
    return {
      type: 'tool_use',
      name: String(block.name ?? 'tool'),
      input: (block.input ?? block.arguments ?? {}) as Record<string, unknown>,
      id: typeof block.id === 'string' ? block.id : undefined,
    }
  }
  if (type === 'tool_result' || type === 'toolResult') {
    const content =
      typeof block.content === 'string'
        ? block.content
        : JSON.stringify(block.content ?? {}, null, 2)
    return {
      type: 'tool_result',
      content,
      toolUseId:
        (typeof block.tool_use_id === 'string' ? block.tool_use_id : undefined) ||
        (typeof block.toolCallId === 'string' ? block.toolCallId : undefined),
      name: typeof block.name === 'string' ? block.name : undefined,
    }
  }
  if (type === 'image' || type === 'attachment') return null
  return null
}

function parseAttachmentsFromContent(content: unknown): MessageAttachment[] {
  if (!Array.isArray(content)) return []
  const attachments: MessageAttachment[] = []
  for (const item of content) {
    if (!item || typeof item !== 'object') continue
    const block = item as Record<string, unknown>
    if (block.type === 'image') {
      const source = block.source as Record<string, unknown> | undefined
      const data = typeof source?.data === 'string' ? source.data : undefined
      const mimeType =
        (typeof source?.media_type === 'string' ? source.media_type : undefined) ||
        (typeof block.mimeType === 'string' ? block.mimeType : 'image/png')
      if (data) {
        attachments.push({
          url: `data:${mimeType};base64,${data}`,
          mimeType,
          kind: 'image',
        })
      }
      continue
    }
    if (block.type === 'attachment' && block.attachment && typeof block.attachment === 'object') {
      const att = block.attachment as Record<string, unknown>
      const url = typeof att.url === 'string' ? att.url : undefined
      if (!url) continue
      const kind = att.kind === 'image' || att.kind === 'file' ? att.kind : 'file'
      attachments.push({
        url,
        fileName: typeof att.label === 'string' ? att.label : undefined,
        mimeType: typeof att.mimeType === 'string' ? att.mimeType : undefined,
        kind,
      })
    }
  }
  return attachments
}

function parseContent(content: unknown): MessageBlock[] {
  if (!content) return []
  if (typeof content === 'string') return content ? [{ type: 'text', text: content }] : []
  if (!Array.isArray(content)) return []
  const blocks: MessageBlock[] = []
  for (const item of content) {
    if (typeof item === 'string') {
      blocks.push({ type: 'text', text: item })
      continue
    }
    if (item && typeof item === 'object') {
      const parsed = parseContentBlock(item as Record<string, unknown>)
      if (parsed) blocks.push(parsed)
    }
  }
  return blocks
}

export function parseHistoryMessages(raw: unknown[]): ChatMessage[] {
  const parsed: Array<ChatMessage & { isToolResult?: boolean }> = []

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    const roleRaw = typeof record.role === 'string' ? record.role.toLowerCase() : ''
    if (roleRaw !== 'user' && roleRaw !== 'assistant' && roleRaw !== 'toolresult') continue

    const blocks = parseContent(record.content)
    const attachments = parseAttachmentsFromContent(record.content)
    const timestamp =
      typeof record.timestamp === 'number'
        ? record.timestamp
        : typeof record.createdAt === 'number'
          ? record.createdAt
          : Date.now()
    const id =
      (typeof record.id === 'string' && record.id) ||
      (typeof record.messageId === 'string' && record.messageId) ||
      `${roleRaw}-${timestamp}-${parsed.length}`

    if (roleRaw === 'toolresult') {
      parsed.push({
        id,
        role: 'assistant',
        content: '',
        timestamp,
        blocks: blocks.length
          ? blocks
          : [{ type: 'tool_result', content: extractText(record.content) }],
        isToolResult: true,
      })
      continue
    }

    const text =
      blocks
        .filter((b): b is Extract<MessageBlock, { type: 'text' }> => b.type === 'text')
        .map((b) => b.text)
        .join('\n') || extractText(record.content)

    if (!text && blocks.length === 0 && attachments.length === 0) continue

    parsed.push({
      id,
      role: roleRaw as 'user' | 'assistant',
      content: text || (attachments.length ? `已发送 ${attachments.length} 个附件` : ''),
      timestamp,
      blocks,
      attachments: attachments.length ? attachments : undefined,
    })
  }

  const merged: ChatMessage[] = []
  for (const msg of parsed) {
    if (msg.isToolResult && merged.length > 0 && merged[merged.length - 1].role === 'assistant') {
      const last = merged[merged.length - 1]
      merged[merged.length - 1] = {
        ...last,
        blocks: [...(last.blocks ?? []), ...(msg.blocks ?? [])],
      }
    } else if (!msg.isToolResult) {
      merged.push(msg)
    }
  }

  return merged
}

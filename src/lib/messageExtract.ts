type ContentBlock = {
  type?: string
  text?: string
  thinking?: string
  content?: string
}

export type ChatPayloadMessage = {
  content?: unknown
}

export function extractText(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map((block) => {
      if (typeof block === 'string') return block
      const item = block as ContentBlock
      if (item.type === 'text' || item.type === 'output_text') return item.text ?? ''
      if (item.type === 'thinking') return ''
      return item.text ?? item.content ?? ''
    })
    .filter(Boolean)
    .join('\n')
    .trim()
}

export function extractTextFromMessage(message: ChatPayloadMessage | undefined): string {
  return extractText(message?.content)
}

export function extractThinking(message: ChatPayloadMessage | undefined): string {
  const content = message?.content
  if (!Array.isArray(content)) return ''
  return content
    .filter((b) => (b as ContentBlock).type === 'thinking')
    .map((b) => {
      const item = b as ContentBlock
      return item.thinking || item.text || ''
    })
    .filter(Boolean)
    .join('\n')
}

export function renderSimpleMarkdown(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

  const withCode = escaped.replace(/```([\s\S]*?)```/g, (_match, code: string) => {
    return `<pre><code>${code.trim()}</code></pre>`
  })

  const withInline = withCode.replace(/`([^`]+)`/g, '<code>$1</code>')
  const withBold = withInline.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')

  const paragraphs = withBold
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      if (p.startsWith('<pre>')) return p
      if (/^[-*]\s/.test(p)) {
        const items = p
          .split(/\n/)
          .map((line) => line.replace(/^[-*]\s+/, '').trim())
          .filter(Boolean)
          .map((line) => `<li>${line}</li>`)
          .join('')
        return `<ul>${items}</ul>`
      }
      return `<p>${p.replace(/\n/g, '<br>')}</p>`
    })

  return paragraphs.join('')
}

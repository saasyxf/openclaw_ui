export interface PendingAttachment {
  id: string
  fileName: string
  mimeType: string
  dataUrl: string
  previewUrl?: string
  sizeBytes: number
  kind: 'image' | 'file'
}

export interface GatewayAttachment {
  type: 'image' | 'file'
  mimeType: string
  fileName: string
  content: string
}

export interface MessageAttachment {
  url: string
  fileName?: string
  mimeType?: string
  kind: 'image' | 'file'
}

const VIDEO_EXT = /\.(?:avi|m4v|mov|mp4|mpeg|mpg|webm)$/i
const MAX_FILE_BYTES = 10 * 1024 * 1024

export function genAttachmentId(): string {
  return `att-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function isAllowedFile(file: File): boolean {
  if (file.type.startsWith('video/')) return false
  if (VIDEO_EXT.test(file.name)) return false
  if (file.size > MAX_FILE_BYTES) return false
  return true
}

function attachmentKind(mimeType: string): 'image' | 'file' {
  return mimeType.startsWith('image/') ? 'image' : 'file'
}

function parseDataUrl(dataUrl: string): { mimeType: string; content: string } | null {
  const match = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl)
  if (!match) return null
  return { mimeType: match[1], content: match[2].replace(/\s/g, '') }
}

export function createPreviewUrl(file: File): string | undefined {
  if (!file.type.startsWith('image/')) return undefined
  return URL.createObjectURL(file)
}

export function revokePreviewUrl(url?: string) {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url)
}

export function fileToPendingAttachment(file: File): Promise<PendingAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : ''
      if (!dataUrl) {
        reject(new Error('无法读取文件'))
        return
      }
      const mimeType = file.type || 'application/octet-stream'
      resolve({
        id: genAttachmentId(),
        fileName: file.name,
        mimeType,
        dataUrl,
        previewUrl: createPreviewUrl(file),
        sizeBytes: file.size,
        kind: attachmentKind(mimeType),
      })
    }
    reader.onerror = () => reject(reader.error ?? new Error('读取文件失败'))
    reader.readAsDataURL(file)
  })
}

export function toGatewayAttachments(attachments: PendingAttachment[]): GatewayAttachment[] {
  return attachments
    .map((item) => {
      const parsed = parseDataUrl(item.dataUrl)
      if (!parsed) return null
      return {
        type: item.kind,
        mimeType: parsed.mimeType,
        fileName: item.fileName,
        content: parsed.content,
      }
    })
    .filter((item): item is GatewayAttachment => item !== null)
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`
  return `${bytes} B`
}

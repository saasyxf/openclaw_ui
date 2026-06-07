import {
  buildDeviceAuthPayload,
  signPayload,
  type DeviceIdentity,
} from './deviceIdentity'
import { parseGatewayError } from './gatewayError'
import { genId } from './utils'
import type { GatewayStatus } from '../types/chat'

export type JsonPayload = Record<string, unknown>
export type GatewayEventHandler = (event: string, payload: JsonPayload) => void

interface GatewayMessage {
  type: 'event' | 'res'
  event?: string
  payload?: JsonPayload
  id?: string
  ok?: boolean
  error?: unknown
}

export class GatewayClient {
  private ws: WebSocket | null = null
  private pendingRequests = new Map<
    string,
    { resolve: (value: JsonPayload) => void; reject: (reason: unknown) => void }
  >()
  private eventHandlers: GatewayEventHandler[] = []
  private onStatus: (status: GatewayStatus) => void = () => {}
  private onError: (message: string) => void = () => {}
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private reconnectAttempts = 0
  private connected = false
  private autoReconnect = false
  private connectNonce: string | null = null
  private deviceIdentity: DeviceIdentity | null = null
  private handshakeDone = false
  private intentionalClose = false

  private wsUrl: string
  private authToken: string
  private authMode: 'token' | 'password'
  private clientId: string

  constructor(
    wsUrl: string,
    authToken: string,
    authMode: 'token' | 'password' = 'token',
    clientId = 'webchat',
  ) {
    this.wsUrl = wsUrl
    this.authToken = authToken
    this.authMode = authMode
    this.clientId = clientId
  }

  setCredentials(wsUrl: string, authToken: string, authMode: 'token' | 'password' = 'token') {
    this.wsUrl = wsUrl
    this.authToken = authToken
    this.authMode = authMode
  }

  setDeviceIdentity(identity: DeviceIdentity) {
    this.deviceIdentity = identity
  }

  onStatusChange(fn: (status: GatewayStatus) => void) {
    this.onStatus = fn
  }

  onConnectError(fn: (message: string) => void) {
    this.onError = fn
  }

  onEvent(fn: GatewayEventHandler) {
    this.eventHandlers.push(fn)
    return () => {
      this.eventHandlers = this.eventHandlers.filter((h) => h !== fn)
    }
  }

  connect() {
    this.clearReconnectTimer()
    this.intentionalClose = false
    this.handshakeDone = false
    this.autoReconnect = false

    if (this.ws) {
      this.intentionalClose = true
      this.ws.close()
      this.ws = null
    }

    this.connected = false
    this.onStatus('connecting')

    try {
      this.ws = new WebSocket(this.wsUrl)
    } catch (err) {
      this.onError(parseGatewayError(err))
      this.onStatus('disconnected')
      return
    }

    this.ws.onopen = () => {
      /* wait for connect.challenge */
    }

    this.ws.onmessage = (ev) => {
      let msg: GatewayMessage
      try {
        msg = JSON.parse(ev.data as string) as GatewayMessage
      } catch {
        return
      }

      if (msg.type === 'event') {
        if (msg.event === 'connect.challenge') {
          const payload = msg.payload
          this.connectNonce =
            payload && typeof payload.nonce === 'string' ? payload.nonce : null
          void this.handleChallenge()
        } else {
          for (const handler of this.eventHandlers) {
            handler(msg.event ?? '', msg.payload ?? {})
          }
        }
        return
      }

      if (msg.type === 'res' && msg.id) {
        const pending = this.pendingRequests.get(msg.id)
        if (!pending) return
        this.pendingRequests.delete(msg.id)
        if (msg.ok) pending.resolve(msg.payload ?? {})
        else pending.reject(msg.error ?? msg.payload ?? 'unknown error')
      }
    }

    this.ws.onclose = (ev) => {
      const wasConnected = this.connected
      this.ws = null
      this.connected = false

      if (!this.intentionalClose && !wasConnected && !this.handshakeDone) {
        const reason = ev.reason?.trim()
        this.onError(
          reason
            ? `WebSocket 连接失败：${reason}`
            : `WebSocket 连接失败 (code ${ev.code || 1006})，请检查地址与 Gateway 是否运行`,
        )
      }

      this.onStatus('disconnected')
      this.pendingRequests.forEach((p) => p.reject(new Error('disconnected')))
      this.pendingRequests.clear()

      if (this.autoReconnect) this.scheduleReconnect()
    }

    this.ws.onerror = () => {
      /* onclose provides the user-visible error */
    }
  }

  private async handleChallenge() {
    const id = genId('connect')
    const role = 'operator'
    const scopes = [
      'operator.read',
      'operator.write',
      'operator.admin',
      'operator.approvals',
    ]
    const signedAtMs = Date.now()
    const nonce = this.connectNonce ?? undefined

    let device: Record<string, unknown> | undefined
    if (this.deviceIdentity) {
      const payload = buildDeviceAuthPayload({
        deviceId: this.deviceIdentity.id,
        clientId: this.clientId,
        clientMode: 'webchat',
        role,
        scopes,
        signedAtMs,
        token: this.authMode === 'password' ? null : this.authToken || null,
        nonce,
      })
      const signature = await signPayload(this.deviceIdentity.keyPair.privateKey, payload)
      device = {
        id: this.deviceIdentity.id,
        publicKey: this.deviceIdentity.publicKeyRaw,
        signature,
        signedAt: signedAtMs,
        nonce,
      }
    }

    try {
      await this.request(id, 'connect', {
        minProtocol: 3,
        maxProtocol: 4,
        client: {
          id: this.clientId,
          version: '1.0.0',
          platform: 'web',
          mode: 'webchat',
        },
        role,
        scopes,
        caps: [],
        commands: [],
        permissions: {},
        auth:
          this.authMode === 'password'
            ? { password: this.authToken }
            : { token: this.authToken },
        device,
        locale: navigator.language || 'zh-CN',
        userAgent: 'openclaw-web/1.0.0',
      })
      this.connected = true
      this.handshakeDone = true
      this.reconnectAttempts = 0
      this.onStatus('connected')
    } catch (err) {
      const errObj = err as Record<string, unknown> | undefined
      const code =
        (errObj?.code as string | undefined) ??
        ((errObj?.details as Record<string, unknown> | undefined)?.code as string | undefined)
      const message = parseGatewayError(err)

      if (code === 'NOT_PAIRED' || message.includes('NOT_PAIRED')) {
        this.handshakeDone = true
        this.onStatus('pairing')
        this.onError('设备等待配对：请在 Gateway 控制台批准此浏览器设备')
        return
      }

      this.onError(message)
      this.intentionalClose = true
      if (this.ws) {
        this.ws.close()
        this.ws = null
      }
      this.connected = false
      this.onStatus('disconnected')
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return
    const base = Math.min(1000 * 2 ** this.reconnectAttempts, 30000)
    const jitter = Math.random() * base * 0.3
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.reconnectAttempts += 1
      this.connect()
    }, base + jitter)
  }

  private clearReconnectTimer() {
    if (!this.reconnectTimer) return
    clearTimeout(this.reconnectTimer)
    this.reconnectTimer = null
  }

  disconnect() {
    this.autoReconnect = false
    this.reconnectAttempts = 0
    this.clearReconnectTimer()
    this.intentionalClose = true
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.connected = false
    this.onStatus('disconnected')
  }

  request(id: string, method: string, params: JsonPayload): Promise<JsonPayload> {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        reject(new Error('WebSocket 未连接'))
        return
      }
      this.pendingRequests.set(id, { resolve, reject })
      this.ws.send(JSON.stringify({ type: 'req', id, method, params }))
      setTimeout(() => {
        if (!this.pendingRequests.has(id)) return
        this.pendingRequests.delete(id)
        reject(new Error('请求超时'))
      }, 60000)
    })
  }

  async send(method: string, params: JsonPayload): Promise<JsonPayload> {
    return this.request(genId('req'), method, params)
  }

  get isConnected() {
    return this.connected
  }
}

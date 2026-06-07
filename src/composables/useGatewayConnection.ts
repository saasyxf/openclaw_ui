import { computed, onUnmounted, ref, shallowRef } from 'vue'
import { GatewayClient } from '../lib/gateway'
import { parseGatewayError } from '../lib/gatewayError'
import {
  getStoredCredentials,
  normalizeCredentials,
  resolveDefaultWsUrl,
  storeCredentials,
} from '../lib/credentials'
import { getOrCreateDeviceIdentity } from '../lib/deviceIdentity'
import type { GatewayCredentials, GatewayStatus } from '../types/chat'
import type { GatewayConnection } from './gatewayInjection'

export function useGatewayConnection(): GatewayConnection {
  const clientRef = shallowRef<GatewayClient | null>(null)
  const status = ref<GatewayStatus>('disconnected')
  const connectError = ref<string | null>(null)
  const showSettings = ref(false)
  const credentials = ref<GatewayCredentials>({
    wsUrl: resolveDefaultWsUrl(),
    token: '',
    authMode: 'token',
  })

  let setupGeneration = 0

  const isConnected = computed(() => status.value === 'connected')
  const isPairing = computed(() => status.value === 'pairing')
  const isConnecting = computed(() => status.value === 'connecting')

  async function setupClient(creds: GatewayCredentials) {
    const generation = ++setupGeneration

    if (clientRef.value) {
      clientRef.value.disconnect()
      clientRef.value = null
    }

    const client = new GatewayClient(creds.wsUrl, creds.token, creds.authMode)
    clientRef.value = client
    credentials.value = creds

    try {
      const identity = await getOrCreateDeviceIdentity()
      if (generation !== setupGeneration) return
      client.setDeviceIdentity(identity)
    } catch (err) {
      connectError.value = `设备身份初始化失败：${String(err)}`
      status.value = 'disconnected'
      showSettings.value = true
      return
    }

    client.onStatusChange((next) => {
      if (generation !== setupGeneration) return
      status.value = next
      if (next === 'connected') {
        connectError.value = null
        showSettings.value = false
      }
    })

    client.onConnectError((message) => {
      if (generation !== setupGeneration) return
      connectError.value = message
      showSettings.value = true
    })

    client.connect()
  }

  async function connect(creds?: GatewayCredentials) {
    const next = normalizeCredentials(creds ?? credentials.value)
    storeCredentials(next)
    credentials.value = next
    connectError.value = null
    status.value = 'connecting'
    showSettings.value = true
    await setupClient(next)
  }

  function openSettings() {
    showSettings.value = true
  }

  const stored = getStoredCredentials()
  if (stored) {
    credentials.value = stored
    void connect(stored)
  } else {
    showSettings.value = true
  }

  onUnmounted(() => {
    setupGeneration += 1
    clientRef.value?.disconnect()
  })

  return {
    clientRef,
    status,
    isConnected,
    isPairing,
    isConnecting,
    connectError,
    showSettings,
    credentials,
    connect,
    openSettings,
  }
}

export function getGatewayClient(connection: GatewayConnection): GatewayClient | null {
  const client = connection.clientRef.value
  if (!client?.isConnected) {
    connection.connectError.value = '未连接到 Gateway'
    connection.showSettings.value = true
    return null
  }
  return client
}

export async function withGatewayClient<T>(
  connection: GatewayConnection,
  fn: (client: GatewayClient) => Promise<T>,
): Promise<T | undefined> {
  const client = getGatewayClient(connection)
  if (!client) return undefined
  try {
    return await fn(client)
  } catch (err) {
    connection.connectError.value = parseGatewayError(err)
    return undefined
  }
}

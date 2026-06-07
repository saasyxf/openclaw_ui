import { inject } from 'vue'
import type { ComputedRef, InjectionKey, Ref, ShallowRef } from 'vue'
import type { GatewayClient } from '../lib/gateway'
import type { GatewayCredentials, GatewayStatus } from '../types/chat'

export interface GatewayConnection {
  clientRef: ShallowRef<GatewayClient | null>
  status: Ref<GatewayStatus>
  isConnected: ComputedRef<boolean>
  isPairing: ComputedRef<boolean>
  isConnecting: ComputedRef<boolean>
  connectError: Ref<string | null>
  showSettings: Ref<boolean>
  credentials: Ref<GatewayCredentials>
  connect: (creds?: GatewayCredentials) => Promise<void>
  openSettings: () => void
}

export const gatewayKey: InjectionKey<GatewayConnection> = Symbol('gateway')

export function useGatewayInject(): GatewayConnection {
  const gateway = inject(gatewayKey)
  if (!gateway) {
    throw new Error('Gateway connection not provided')
  }
  return gateway
}

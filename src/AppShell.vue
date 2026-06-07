<script setup lang="ts">
import { provide } from 'vue'
import { useGateway } from './composables/useGateway'
import { chatKey } from './composables/chatInjection'
import { gatewayKey } from './composables/gatewayInjection'
import { useGatewayConnection } from './composables/useGatewayConnection'
import AppSidebar from './components/AppSidebar.vue'
import SettingsModal from './components/SettingsModal.vue'

const connection = useGatewayConnection()
provide(gatewayKey, connection)

const showSettings = connection.showSettings
const credentials = connection.credentials
const connectError = connection.connectError
const isPairing = connection.isPairing
const isConnecting = connection.isConnecting

const chat = useGateway(connection)
provide(chatKey, chat)

const {
  isConnected,
  activeSessionKey,
  sessions,
  connect,
  switchSession,
  createSession,
  openSettings,
} = chat

function closeSettings() {
  connection.showSettings.value = false
}
</script>

<template>
  <div class="h-screen flex overflow-hidden bg-background text-on-surface selection:bg-electric-pink/30">
    <AppSidebar
      :sessions="sessions"
      :active-session-key="activeSessionKey"
      :is-connected="isConnected"
      @create-session="createSession"
      @switch-session="switchSession"
      @open-settings="openSettings"
    />

    <router-view />

    <SettingsModal
      :open="showSettings"
      :credentials="credentials"
      :error="connectError"
      :is-pairing="isPairing"
      :is-connecting="isConnecting"
      @close="closeSettings"
      @connect="connect"
    />
  </div>
</template>

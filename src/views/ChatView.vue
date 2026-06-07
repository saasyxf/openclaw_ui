<script setup lang="ts">
import { useChatInject } from '../composables/chatInjection'
import ChatHeader from '../components/ChatHeader.vue'
import ChatPanel from '../components/ChatPanel.vue'
import ChatComposer from '../components/ChatComposer.vue'
import ConnectionBanner from '../components/ConnectionBanner.vue'

const {
  status,
  isConnected,
  activeSessionKey,
  messages,
  assistantName,
  currentModel,
  contextUsage,
  isGenerating,
  isLoadingHistory,
  connectError,
  sendMessage,
  abort,
  openSettings,
} = useChatInject()
</script>

<template>
  <div class="flex-1 flex flex-col min-w-0 min-h-0">
    <ChatHeader :session-key="activeSessionKey" :status="status" />

    <ConnectionBanner
      :status="status"
      :error="connectError"
      @open-settings="openSettings"
    />

    <ChatPanel
      :messages="messages"
      :assistant-name="assistantName"
      :is-loading-history="isLoadingHistory"
    />

    <ChatComposer
      :is-connected="isConnected"
      :is-generating="isGenerating"
      :assistant-name="assistantName"
      :current-model="currentModel"
      :context-usage="contextUsage"
      @send="(text, attachments) => sendMessage(text, attachments)"
      @abort="abort"
    />
  </div>
</template>

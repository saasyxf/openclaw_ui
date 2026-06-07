<script setup lang="ts">
import type { GatewayStatus } from '../types/chat'

defineProps<{
  status: GatewayStatus
  error: string | null
}>()

const emit = defineEmits<{
  openSettings: []
}>()
</script>

<template>
  <div
    v-if="status !== 'connected'"
    class="mx-8 mb-4 rounded-xl border border-glass-stroke bg-surface-container-low/80 px-4 py-3 flex items-center justify-between gap-4 shrink-0"
  >
    <div class="text-sm text-on-surface-variant">
      <span v-if="status === 'connecting'">正在连接 Gateway…</span>
      <span v-else-if="status === 'pairing'">等待设备配对批准…</span>
      <span v-else>
        {{ error || '未连接到 Gateway' }}
      </span>
    </div>
    <button
      type="button"
      class="text-sm font-bold text-electric-pink hover:underline shrink-0"
      @click="emit('openSettings')"
    >
      连接设置
    </button>
  </div>
</template>

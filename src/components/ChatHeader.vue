<script setup lang="ts">
import { computed } from 'vue'
// import { extractAgentId } from '../lib/sessionKey'
import type { GatewayStatus } from '../types/chat'

const props = defineProps<{
  sessionKey: string
  status: GatewayStatus
}>()

const breadcrumb = computed(() => {
  // const agent = extractAgentId(props.sessionKey) ?? 'main'
  // return ['硅基干警', agent, '聊天']
  return ['硅基干警', '聊天']
})
</script>

<template>
  <header
    class="flex items-center justify-between px-6 h-14 border-b border-glass-stroke bg-background/60 backdrop-blur-md shrink-0"
  >
    <div class="flex items-center gap-2 text-sm">
      <template v-for="(part, index) in breadcrumb" :key="part">
        <span
          :class="index === breadcrumb.length - 1 ? 'text-on-surface font-medium' : 'text-on-surface-variant'"
        >
          {{ part }}
        </span>
        <span v-if="index < breadcrumb.length - 1" class="text-on-surface-variant/50">›</span>
      </template>
    </div>

    <div class="flex items-center gap-3 text-xs text-on-surface-variant">
      <span
        class="inline-flex items-center gap-1.5 px-2 py-1 rounded-full border border-glass-stroke"
        :class="status === 'connected' ? 'text-electric-pink border-electric-pink/30' : ''"
      >
        <span
          class="w-1.5 h-1.5 rounded-full"
          :class="status === 'connected' ? 'bg-electric-pink' : 'bg-on-surface-variant/50'"
        />
        {{ status === 'connected' ? '已连接' : status === 'connecting' ? '连接中' : '未连接' }}
      </span>
    </div>
  </header>
</template>

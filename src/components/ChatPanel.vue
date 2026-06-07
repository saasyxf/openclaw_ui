<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import ChatMessageItem from './ChatMessageItem.vue'
import type { ChatMessage } from '../types/chat'

const props = defineProps<{
  messages: ChatMessage[]
  assistantName: string
  isLoadingHistory: boolean
}>()

const scrollEl = ref<HTMLElement | null>(null)

async function scrollToBottom() {
  await nextTick()
  if (scrollEl.value) {
    scrollEl.value.scrollTop = scrollEl.value.scrollHeight
  }
}

watch(
  () => [props.messages.length, props.messages.at(-1)?.content, props.messages.at(-1)?.isStreaming],
  () => {
    void scrollToBottom()
  },
)
</script>

<template>
  <div ref="scrollEl" class="flex-1 overflow-y-auto custom-scrollbar px-6 py-6 min-h-0">
    <div
      v-if="isLoadingHistory"
      class="text-center text-on-surface-variant text-sm py-12"
    >
      加载会话历史…
    </div>

    <div v-else-if="messages.length === 0" class="text-center text-on-surface-variant text-sm py-16">
      暂无消息，向 Assistant 发送第一条消息吧。
    </div>

    <div v-else class="space-y-8">
      <ChatMessageItem
        v-for="msg in messages"
        :key="msg.id"
        :message="msg"
        :assistant-name="assistantName"
      />
    </div>
  </div>
</template>

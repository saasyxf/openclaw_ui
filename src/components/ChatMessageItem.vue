<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatTime } from '../lib/utils'
import { renderSimpleMarkdown } from '../lib/messageExtract'
import type { ChatMessage } from '../types/chat'

const props = defineProps<{
  message: ChatMessage
  assistantName?: string
}>()

const showThinking = ref(false)
const isUser = computed(() => props.message.role === 'user')
const isAssistant = computed(() => props.message.role === 'assistant')
const rendered = computed(() =>
  isAssistant.value ? renderSimpleMarkdown(props.message.content) : props.message.content,
)

const toolBlocks = computed(
  () => props.message.blocks?.filter((b) => b.type === 'tool_use' || b.type === 'tool_result') ?? [],
)
const thinkingText = computed(() => {
  const block = props.message.blocks?.find((b) => b.type === 'thinking')
  return block && block.type === 'thinking' ? block.text : ''
})
</script>

<template>
  <article class="max-w-4xl" :class="isUser ? 'ml-auto' : ''">
    <div v-if="isAssistant" class="flex gap-3">
      <div
        class="w-9 h-9 rounded-full bg-electric-pink/20 border border-electric-pink/40 flex items-center justify-center shrink-0"
      >
        <span
          class="material-symbols-outlined text-electric-pink text-base"
          style="font-variation-settings: 'FILL' 1"
        >
          smart_toy
        </span>
      </div>

      <div class="flex-1 min-w-0 space-y-2">
        <div class="flex items-center gap-2 text-xs text-on-surface-variant">
          <span class="font-medium text-on-surface">{{ assistantName || 'Assistant' }}</span>
          <span>{{ formatTime(message.timestamp) }}</span>
          <span v-if="message.isStreaming" class="text-electric-pink">生成中…</span>
        </div>

        <div
          v-if="thinkingText"
          class="rounded-xl border border-glass-stroke bg-surface-container-low/50 overflow-hidden"
        >
          <button
            type="button"
            class="w-full flex items-center gap-2 px-3 py-2 text-xs text-on-surface-variant hover:bg-white/5"
            @click="showThinking = !showThinking"
          >
            <span class="material-symbols-outlined text-sm">psychology</span>
            Context
            <span class="material-symbols-outlined text-sm ml-auto">
              {{ showThinking ? 'expand_less' : 'expand_more' }}
            </span>
          </button>
          <pre
            v-if="showThinking"
            class="px-3 pb-3 text-xs text-on-surface-variant whitespace-pre-wrap font-code-label"
          >{{ thinkingText }}</pre>
        </div>

        <div
          v-for="(block, i) in toolBlocks"
          :key="i"
          class="rounded-xl border border-glass-stroke bg-void-black/50 px-3 py-2 text-xs font-code-label"
        >
          <div v-if="block.type === 'tool_use'" class="text-nebula-purple">
            🛠 {{ block.name }}
          </div>
          <div v-else class="text-on-surface-variant whitespace-pre-wrap max-h-40 overflow-y-auto">
            {{ block.content }}
          </div>
        </div>

        <div
          class="rounded-2xl border border-glass-stroke bg-surface-container-low px-4 py-3 text-on-surface leading-relaxed"
        >
          <div class="chat-markdown" v-html="rendered" />
          <span
            v-if="message.isStreaming"
            class="inline-block w-2 h-4 ml-1 bg-electric-pink/80 animate-pulse align-middle"
          />
        </div>
      </div>
    </div>

    <div v-else class="flex flex-col items-end gap-2">
      <div
        v-if="message.attachments?.length"
        class="flex flex-wrap justify-end gap-2 max-w-[85%]"
      >
        <template v-for="(att, i) in message.attachments" :key="i">
          <img
            v-if="att.kind === 'image'"
            :src="att.url"
            :alt="att.fileName ?? 'image'"
            class="max-w-[220px] max-h-[220px] rounded-xl border border-white/10 object-cover"
          />
          <a
            v-else
            :href="att.url"
            :download="att.fileName"
            class="flex items-center gap-2 rounded-xl border border-glass-stroke bg-surface-container-low px-3 py-2 text-xs text-on-surface hover:bg-white/5"
          >
            <span class="material-symbols-outlined text-sm">description</span>
            <span class="truncate max-w-[160px]">{{ att.fileName ?? '附件' }}</span>
          </a>
        </template>
      </div>
      <div
        v-if="message.content"
        class="rounded-2xl rounded-tr-md bg-electric-pink text-white px-4 py-3 text-sm max-w-[85%] whitespace-pre-wrap shadow-lg shadow-electric-pink/10"
      >
        {{ message.content }}
      </div>
      <div class="flex items-center gap-2 text-xs text-on-surface-variant pr-1">
        <span>You</span>
        <span>{{ formatTime(message.timestamp) }}</span>
        <span class="material-symbols-outlined text-sm">person</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.chat-markdown :deep(ul) {
  margin: 0.5rem 0;
  padding-left: 1.25rem;
}
</style>

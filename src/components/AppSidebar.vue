<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { sessionLabel } from '../lib/sessionKey'
import type { SessionInfo } from '../types/chat'

const props = defineProps<{
  sessions: SessionInfo[]
  activeSessionKey: string
  isConnected: boolean
}>()

const emit = defineEmits<{
  createSession: []
  switchSession: [key: string]
  openSettings: []
}>()

const route = useRoute()
const router = useRouter()

const recentSessions = computed(() => {
  const sorted = [...props.sessions].sort(
    (a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0),
  )
  const keys = new Set<string>()
  const result: SessionInfo[] = []
  for (const s of sorted) {
    if (!s.key || keys.has(s.key)) continue
    keys.add(s.key)
    result.push(s)
  }
  if (!keys.has(props.activeSessionKey)) {
    result.unshift({
      key: props.activeSessionKey,
      label: sessionLabel(props.activeSessionKey),
    })
  }
  return result.slice(0, 12)
})

const isChat = computed(() => route.path.startsWith('/chat'))
const isCron = computed(() => route.path.startsWith('/cron'))
const isSkills = computed(() => route.path.startsWith('/skills'))

function goChat() {
  void router.push({ path: '/chat', query: route.path.startsWith('/chat') ? route.query : {} })
}
</script>

<template>
  <aside
    class="flex flex-col w-[280px] shrink-0 h-full border-r border-glass-stroke bg-surface-container-lowest/80 backdrop-blur-xl"
  >
    <div class="p-4 border-b border-glass-stroke">
      <div class="flex items-center gap-2 mb-4">
        <span
          class="material-symbols-outlined text-electric-pink text-2xl"
          style="font-variation-settings: 'FILL' 1"
        >
          rocket_launch
        </span>
        <span class="font-bold text-on-surface">硅基干警</span>
      </div>

      <button
        v-if="isChat"
        type="button"
        class="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-glass-stroke bg-surface-container-low hover:bg-white/5 transition-colors text-sm font-medium disabled:opacity-40"
        :disabled="!isConnected"
        @click="emit('createSession')"
      >
        <span class="material-symbols-outlined text-base">add</span>
        新会话
      </button>

      <div v-if="isChat" class="mt-3">
        <select
          class="w-full bg-surface-container border border-glass-stroke rounded-xl px-3 py-2 text-sm outline-none"
          :value="activeSessionKey"
          :disabled="!isConnected"
          @change="emit('switchSession', ($event.target as HTMLSelectElement).value)"
        >
          <option v-for="s in recentSessions" :key="s.key" :value="s.key">
            {{ s.label || sessionLabel(s.key) }}
          </option>
        </select>
      </div>
    </div>

    <div v-if="isChat" class="flex-1 overflow-y-auto custom-scrollbar p-3">
      <p class="text-[10px] font-code-label uppercase tracking-widest text-on-surface-variant px-2 mb-2">
        最近
      </p>
      <div class="space-y-1">
        <button
          v-for="s in recentSessions"
          :key="s.key"
          type="button"
          class="w-full text-left px-3 py-2.5 rounded-xl text-sm transition-colors flex items-center gap-2"
          :class="
            s.key === activeSessionKey
              ? 'bg-electric-pink/15 text-on-surface border border-electric-pink/30'
              : 'text-on-surface-variant hover:bg-white/5 hover:text-on-surface'
          "
          @click="emit('switchSession', s.key)"
        >
          <span
            class="w-2 h-2 rounded-full shrink-0"
            :class="s.hasActiveRun ? 'bg-electric-pink animate-pulse' : s.key === activeSessionKey ? 'bg-electric-pink' : 'bg-on-surface-variant/40'"
          />
          <span class="truncate">{{ s.label || sessionLabel(s.key) }}</span>
        </button>
      </div>
    </div>
    <div v-else class="flex-1" />

    <div class="p-4 border-t border-glass-stroke space-y-2">
      <button
        type="button"
        class="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm transition-colors"
        :class="isChat ? 'bg-white/5 text-on-surface' : 'text-on-surface-variant hover:text-on-surface hover:bg-white/5'"
        @click="goChat"
      >
        <span class="material-symbols-outlined text-base" :style="isChat ? 'font-variation-settings: \'FILL\' 1' : ''">chat</span>
        聊天
      </button>
      <button
        type="button"
        class="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm transition-colors"
        :class="isCron ? 'bg-white/5 text-on-surface' : 'text-on-surface-variant hover:text-on-surface hover:bg-white/5'"
        @click="router.push('/cron')"
      >
        <span class="material-symbols-outlined text-base" :style="isCron ? 'font-variation-settings: \'FILL\' 1' : ''">schedule</span>
        定时任务
      </button>
      <button
        type="button"
        class="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm transition-colors"
        :class="isSkills ? 'bg-white/5 text-on-surface' : 'text-on-surface-variant hover:text-on-surface hover:bg-white/5'"
        @click="router.push('/skills')"
      >
        <span class="material-symbols-outlined text-base" :style="isSkills ? 'font-variation-settings: \'FILL\' 1' : ''">extension</span>
        技能
      </button>
      <button
        type="button"
        class="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-on-surface-variant hover:text-on-surface hover:bg-white/5"
        @click="emit('openSettings')"
      >
        <span class="material-symbols-outlined text-base">settings</span>
        连接设置
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import type { ClawHubSearchResult, ClawHubSkillDetail } from '../../types/skills'

defineProps<{
  query: string
  results: ClawHubSearchResult[] | null
  searchLoading: boolean
  searchError: string | null
  detail: ClawHubSkillDetail | null
  detailSlug: string | null
  detailLoading: boolean
  detailError: string | null
  installSlug: string | null
  installMessage: { kind: 'success' | 'error'; text: string } | null
}>()

const emit = defineEmits<{
  'update:query': [value: string]
  selectDetail: [slug: string]
  closeDetail: []
  install: [slug: string]
}>()
</script>

<template>
  <section class="rounded-2xl border border-glass-stroke bg-surface-container-low p-4 space-y-4 sticky top-0">
    <div>
      <h2 class="text-sm font-medium mb-1">浏览 ClawHub</h2>
      <p class="text-xs text-on-surface-variant">搜索并安装社区技能包</p>
    </div>

    <div>
      <input
        type="search"
        class="w-full bg-surface-container border border-glass-stroke rounded-xl px-3 py-2 text-sm outline-none focus:border-electric-pink/50"
        placeholder="搜索 ClawHub 技能…"
        :value="query"
        @input="emit('update:query', ($event.target as HTMLInputElement).value)"
      />
    </div>

    <p v-if="searchError" class="text-xs text-red-400">{{ searchError }}</p>
    <p
      v-if="installMessage"
      class="text-xs"
      :class="installMessage.kind === 'success' ? 'text-green-400' : 'text-red-400'"
    >
      {{ installMessage.text }}
    </p>

    <div v-if="detailSlug" class="space-y-3 border-t border-glass-stroke pt-3">
      <div class="flex items-center justify-between">
        <span class="text-sm font-medium">技能详情</span>
        <button
          type="button"
          class="text-xs text-on-surface-variant hover:text-on-surface"
          @click="emit('closeDetail')"
        >
          返回列表
        </button>
      </div>

      <div v-if="detailLoading" class="text-sm text-on-surface-variant py-4 text-center">
        加载中…
      </div>
      <p v-else-if="detailError" class="text-xs text-red-400">{{ detailError }}</p>
      <template v-else-if="detail?.skill">
        <div>
          <h3 class="font-medium">{{ detail.skill.displayName }}</h3>
          <p class="text-xs font-mono text-on-surface-variant mt-0.5">{{ detail.skill.slug }}</p>
        </div>
        <p class="text-sm text-on-surface-variant">{{ detail.skill.summary || '无简介' }}</p>
        <p v-if="detail.latestVersion" class="text-xs text-on-surface-variant">
          最新版本：{{ detail.latestVersion.version }}
        </p>
        <p v-if="detail.latestVersion?.changelog" class="text-xs text-on-surface-variant whitespace-pre-wrap">
          {{ detail.latestVersion.changelog }}
        </p>
        <button
          type="button"
          class="w-full px-3 py-2 rounded-xl bg-electric-pink hover:bg-primary-container text-white text-sm font-medium disabled:opacity-40"
          :disabled="installSlug === detail.skill.slug"
          @click="emit('install', detail.skill.slug)"
        >
          {{ installSlug === detail.skill.slug ? '安装中…' : '安装此技能' }}
        </button>
      </template>
    </div>

    <div v-else class="space-y-2 max-h-[calc(100vh-360px)] overflow-y-auto custom-scrollbar">
      <div v-if="searchLoading" class="py-8 text-center text-sm text-on-surface-variant">
        搜索中…
      </div>
      <div v-else-if="!query.trim()" class="py-8 text-center text-sm text-on-surface-variant">
        输入关键词搜索 ClawHub
      </div>
      <div v-else-if="results && results.length === 0" class="py-8 text-center text-sm text-on-surface-variant">
        未找到匹配技能
      </div>
      <button
        v-for="item in results ?? []"
        :key="item.slug"
        type="button"
        class="w-full text-left px-3 py-3 rounded-xl border border-glass-stroke hover:bg-white/5 transition-colors"
        @click="emit('selectDetail', item.slug)"
      >
        <div class="font-medium text-sm">{{ item.displayName }}</div>
        <p class="text-xs text-on-surface-variant mt-1 line-clamp-2">{{ item.summary || item.slug }}</p>
        <div class="flex items-center gap-2 mt-1.5 text-[10px] text-on-surface-variant">
          <span>{{ item.slug }}</span>
          <span v-if="item.version">· v{{ item.version }}</span>
        </div>
      </button>
    </div>
  </section>
</template>

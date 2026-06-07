<script setup lang="ts">
defineProps<{
  content?: string
  loading: boolean
  error?: string
}>()
</script>

<template>
  <div class="rounded-xl border border-glass-stroke bg-surface-container p-3">
    <div class="text-[11px] text-on-surface-variant uppercase tracking-wider mb-2">SKILL.md</div>
    <div v-if="loading" class="text-sm text-on-surface-variant py-4 text-center">加载中…</div>
    <p v-else-if="error" class="text-xs text-red-400">{{ error }}</p>
    <pre
      v-else-if="content"
      class="text-xs text-on-surface-variant whitespace-pre-wrap break-words max-h-64 overflow-y-auto custom-scrollbar font-mono"
    >{{ content }}</pre>
    <p v-else class="text-xs text-on-surface-variant">暂无内容</p>
  </div>
</template>

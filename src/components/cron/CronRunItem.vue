<script setup lang="ts">
import { formatDatetime, statusClass, statusLabel } from '../../lib/cronFormat'
import type { CronRun } from '../../types/cron'

defineProps<{
  run: CronRun
}>()

const emit = defineEmits<{
  openChat: []
}>()

function deliveryLabel(status?: string): string {
  switch (status) {
    case 'delivered':
      return '已投递'
    case 'not-delivered':
      return '未投递'
    case 'not-requested':
      return '未请求'
    default:
      return '未知'
  }
}

function usageText(run: CronRun): string | null {
  const u = run.usage
  if (!u) return null
  if (typeof u.total_tokens === 'number') return `${u.total_tokens} tokens`
  if (typeof u.input_tokens === 'number' && typeof u.output_tokens === 'number') {
    return `${u.input_tokens} in / ${u.output_tokens} out`
  }
  return null
}
</script>

<template>
  <article class="rounded-xl border border-glass-stroke bg-void-black/30 p-3">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <div class="flex items-center gap-2 text-xs">
          <span class="px-2 py-0.5 rounded-full border" :class="statusClass(run.status ?? 'unknown')">
            {{ statusLabel(run.status ?? 'unknown') }}
          </span>
          <span class="text-on-surface-variant">{{ formatDatetime(run.ts) }}</span>
        </div>
        <p v-if="run.summary" class="text-sm mt-2 whitespace-pre-wrap break-words">{{ run.summary }}</p>
        <p
          v-if="run.error"
          class="text-sm mt-2 whitespace-pre-wrap break-words"
          :class="run.status === 'error' ? 'text-red-400' : 'text-on-surface-variant'"
        >
          <span v-if="run.status === 'error'" class="text-[11px] uppercase tracking-wide">失败原因 · </span>{{ run.error }}
        </p>
        <p v-if="!run.summary && !run.error" class="text-sm mt-2 text-on-surface-variant">无摘要</p>
        <p v-if="usageText(run)" class="text-[11px] text-on-surface-variant mt-1">{{ usageText(run) }}</p>
        <p class="text-[11px] text-on-surface-variant mt-1">
          投递: {{ deliveryLabel(run.deliveryStatus) }}
          <span v-if="run.status === 'ok' && run.deliveryStatus === 'not-delivered'" class="text-amber-400">
            （任务已成功，但结果未投递到频道）
          </span>
        </p>
      </div>
      <button
        v-if="run.sessionKey"
        type="button"
        class="shrink-0 px-2 py-1 rounded-lg border border-glass-stroke hover:bg-white/5 text-[11px]"
        @click="emit('openChat')"
      >
        打开会话
      </button>
    </div>
  </article>
</template>

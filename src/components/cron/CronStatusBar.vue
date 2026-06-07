<script setup lang="ts">
import { formatDatetime, formatRelativeTime } from '../../lib/cronFormat'
import type { CronStatus } from '../../types/cron'

defineProps<{
  status: CronStatus | null
  loading: boolean
  error: string | null
}>()

const emit = defineEmits<{
  refresh: []
  newJob: []
  quickCreate: []
}>()
</script>

<template>
  <section class="rounded-2xl border border-glass-stroke bg-surface-container-low p-4 flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-wrap gap-6 text-sm">
      <div>
        <div class="text-[11px] text-on-surface-variant uppercase tracking-wider">Cron 状态</div>
        <span
          class="inline-flex mt-1 px-2 py-0.5 rounded-full text-xs border"
          :class="status?.enabled ? 'text-green-400 border-green-400/30 bg-green-400/10' : 'text-red-400 border-red-400/30 bg-red-400/10'"
        >
          {{ status?.enabled ? '已启用' : status?.enabled === false ? '已禁用' : '—' }}
        </span>
      </div>
      <div>
        <div class="text-[11px] text-on-surface-variant uppercase tracking-wider">任务数</div>
        <div class="mt-1 font-medium">{{ status?.jobs ?? '—' }}</div>
      </div>
      <div>
        <div class="text-[11px] text-on-surface-variant uppercase tracking-wider">下次唤醒</div>
        <div class="mt-1 font-medium">
          {{ status?.nextWakeAtMs ? `${formatDatetime(status.nextWakeAtMs)} (${formatRelativeTime(status.nextWakeAtMs)})` : '—' }}
        </div>
      </div>
    </div>

    <div class="flex items-center gap-2">
      <button
        type="button"
        class="px-3 py-2 rounded-xl border border-glass-stroke hover:bg-white/5 text-sm"
        :disabled="loading"
        @click="emit('refresh')"
      >
        {{ loading ? '刷新中…' : '刷新' }}
      </button>
      <button
        type="button"
        class="px-3 py-2 rounded-xl border border-glass-stroke hover:bg-white/5 text-sm"
        @click="emit('quickCreate')"
      >
        快速创建
      </button>
      <button
        type="button"
        class="px-3 py-2 rounded-xl bg-electric-pink hover:bg-primary-container text-white text-sm font-medium"
        @click="emit('newJob')"
      >
        新建任务
      </button>
    </div>

    <p v-if="error" class="w-full text-xs text-red-400">{{ error }}</p>
  </section>
</template>

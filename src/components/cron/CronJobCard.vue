<script setup lang="ts">
import {
  formatPayloadDetail,
  formatSchedule,
  getJobLastStatus,
  jobSummaryLine,
  statusClass,
  statusLabel,
} from '../../lib/cronFormat'
import type { CronJob } from '../../types/cron'

const props = defineProps<{
  job: CronJob
  selected: boolean
  busy: boolean
}>()

const emit = defineEmits<{
  select: []
  edit: []
  clone: []
  toggle: [enabled: boolean]
  run: [mode: 'force' | 'due']
  history: []
  remove: []
}>()
</script>

<template>
  <article
    class="rounded-xl border p-4 cursor-pointer transition-colors"
    :class="selected ? 'border-electric-pink/50 bg-electric-pink/5' : 'border-glass-stroke bg-void-black/30 hover:bg-white/5'"
    @click="emit('select')"
  >
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0 flex-1">
        <h3 class="font-medium text-on-surface truncate">{{ job.name }}</h3>
        <p class="text-xs text-on-surface-variant mt-1">{{ formatSchedule(job.schedule) }}</p>
        <p class="text-xs text-on-surface-variant mt-1 line-clamp-2">{{ formatPayloadDetail(job) }}</p>
        <p v-if="job.agentId" class="text-[11px] text-on-surface-variant mt-1">Agent: {{ job.agentId }}</p>
      </div>
      <span class="shrink-0 text-[11px] px-2 py-0.5 rounded-full border" :class="statusClass(getJobLastStatus(job))">
        {{ statusLabel(getJobLastStatus(job)) }}
      </span>
    </div>

    <p class="text-[11px] text-on-surface-variant mt-2">{{ jobSummaryLine(job) }}</p>
    <p
      v-if="getJobLastStatus(job) === 'error' && job.state?.lastError"
      class="text-[11px] text-red-400 mt-1 line-clamp-2"
      :title="job.state.lastError"
    >
      失败原因：{{ job.state.lastError }}
    </p>

    <div class="flex flex-wrap gap-1 mt-3">
      <span class="text-[10px] px-2 py-0.5 rounded-full border" :class="job.enabled ? 'text-green-400 border-green-400/30' : 'text-red-400 border-red-400/30'">
        {{ job.enabled ? '启用' : '禁用' }}
      </span>
      <span class="text-[10px] px-2 py-0.5 rounded-full border border-glass-stroke text-on-surface-variant">{{ job.sessionTarget }}</span>
      <span class="text-[10px] px-2 py-0.5 rounded-full border border-glass-stroke text-on-surface-variant">{{ job.wakeMode }}</span>
    </div>

    <div class="flex flex-wrap gap-1 mt-3" @click.stop>
      <button type="button" class="px-2 py-1 rounded-lg text-[11px] border border-glass-stroke hover:bg-white/5 disabled:opacity-40" :disabled="busy" @click="emit('edit')">编辑</button>
      <button type="button" class="px-2 py-1 rounded-lg text-[11px] border border-glass-stroke hover:bg-white/5 disabled:opacity-40" :disabled="busy" @click="emit('clone')">克隆</button>
      <button type="button" class="px-2 py-1 rounded-lg text-[11px] border border-glass-stroke hover:bg-white/5 disabled:opacity-40" :disabled="busy" @click="emit('toggle', !job.enabled)">
        {{ job.enabled ? '禁用' : '启用' }}
      </button>
      <button type="button" class="px-2 py-1 rounded-lg text-[11px] border border-glass-stroke hover:bg-white/5 disabled:opacity-40" :disabled="busy" @click="emit('run', 'force')">运行</button>
      <button type="button" class="px-2 py-1 rounded-lg text-[11px] border border-glass-stroke hover:bg-white/5 disabled:opacity-40" :disabled="busy" @click="emit('run', 'due')">到期运行</button>
      <button type="button" class="px-2 py-1 rounded-lg text-[11px] border border-glass-stroke hover:bg-white/5 disabled:opacity-40" :disabled="busy" @click="emit('history')">历史</button>
      <button type="button" class="px-2 py-1 rounded-lg text-[11px] border border-glass-stroke hover:bg-white/5 disabled:opacity-40 text-red-400" :disabled="busy" @click="emit('remove')">删除</button>
    </div>
  </article>
</template>

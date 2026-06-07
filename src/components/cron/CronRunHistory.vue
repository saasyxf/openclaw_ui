<script setup lang="ts">
import CronRunItem from './CronRunItem.vue'
import type { CronJob, CronRun, DeliveryStatus, RunScope, RunStatus, SortDir } from '../../types/cron'

const props = defineProps<{
  runs: CronRun[]
  runsTotal: number
  runsHasMore: boolean
  runsLoading: boolean
  runsLoadingMore: boolean
  runsScope: RunScope
  runsJobId: string | null
  runsQuery: string
  runsStatuses: RunStatus[]
  runsDeliveryStatuses: DeliveryStatus[]
  runsSortDir: SortDir
  jobs: CronJob[]
}>()

const emit = defineEmits<{
  'update:runsScope': [value: RunScope]
  'update:runsJobId': [value: string | null]
  'update:runsQuery': [value: string]
  'update:runsStatuses': [value: RunStatus[]]
  'update:runsDeliveryStatuses': [value: DeliveryStatus[]]
  'update:runsSortDir': [value: SortDir]
  loadMore: []
  applyFilters: []
  openChat: [sessionKey: string]
}>()

const selectedJob = () => props.jobs.find((j) => j.id === props.runsJobId)

function toggleStatus(list: RunStatus[], value: RunStatus, checked: boolean) {
  const set = new Set(list)
  if (checked) set.add(value)
  else set.delete(value)
  emit('update:runsStatuses', Array.from(set))
  emit('applyFilters')
}

function toggleDelivery(list: DeliveryStatus[], value: DeliveryStatus, checked: boolean) {
  const set = new Set(list)
  if (checked) set.add(value)
  else set.delete(value)
  emit('update:runsDeliveryStatuses', Array.from(set))
  emit('applyFilters')
}
</script>

<template>
  <section class="rounded-2xl border border-glass-stroke bg-surface-container-low p-4">
    <div class="flex items-start justify-between gap-3 mb-4">
      <div>
        <h2 class="font-medium">运行历史</h2>
        <p class="text-xs text-on-surface-variant mt-1">
          {{ runsScope === 'all' ? '全部任务' : selectedJob()?.name ?? runsJobId ?? '选中任务' }}
        </p>
      </div>
      <span class="text-xs text-on-surface-variant">{{ runs.length }} / {{ runsTotal }}</span>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
      <label class="block text-xs">
        <span class="text-on-surface-variant">范围</span>
        <select
          class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
          :value="runsScope"
          @change="emit('update:runsScope', ($event.target as HTMLSelectElement).value as RunScope); emit('applyFilters')"
        >
          <option value="all">全部任务</option>
          <option value="job" :disabled="!runsJobId">当前选中任务</option>
        </select>
      </label>
      <label class="block text-xs sm:col-span-2">
        <span class="text-on-surface-variant">搜索</span>
        <input
          class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
          :value="runsQuery"
          placeholder="搜索运行记录…"
          @input="emit('update:runsQuery', ($event.target as HTMLInputElement).value)"
          @change="emit('applyFilters')"
        />
      </label>
      <label class="block text-xs">
        <span class="text-on-surface-variant">排序</span>
        <select
          class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
          :value="runsSortDir"
          @change="emit('update:runsSortDir', ($event.target as HTMLSelectElement).value as SortDir); emit('applyFilters')"
        >
          <option value="desc">最新优先</option>
          <option value="asc">最早优先</option>
        </select>
      </label>
    </div>

    <div class="flex flex-wrap gap-4 mb-4 text-xs">
      <div>
        <span class="text-on-surface-variant">运行状态：</span>
        <label v-for="s in ['ok', 'error', 'skipped'] as RunStatus[]" :key="s" class="inline-flex items-center gap-1 mr-3">
          <input
            type="checkbox"
            :checked="runsStatuses.includes(s)"
            @change="toggleStatus(runsStatuses, s, ($event.target as HTMLInputElement).checked)"
          />
          {{ s }}
        </label>
      </div>
      <div>
        <span class="text-on-surface-variant">投递：</span>
        <label v-for="s in ['delivered', 'not-delivered', 'unknown'] as DeliveryStatus[]" :key="s" class="inline-flex items-center gap-1 mr-3">
          <input
            type="checkbox"
            :checked="runsDeliveryStatuses.includes(s)"
            @change="toggleDelivery(runsDeliveryStatuses, s, ($event.target as HTMLInputElement).checked)"
          />
          {{ s }}
        </label>
      </div>
    </div>

    <div v-if="runsScope === 'job' && !runsJobId" class="text-sm text-on-surface-variant py-6 text-center">
      请先选择一个任务查看历史
    </div>
    <div v-else-if="runsLoading && runs.length === 0" class="text-sm text-on-surface-variant py-6 text-center">
      加载历史中…
    </div>
    <div v-else-if="runs.length === 0" class="text-sm text-on-surface-variant py-6 text-center">
      暂无运行记录
    </div>
    <div v-else class="space-y-2">
      <CronRunItem
        v-for="(run, i) in runs"
        :key="run.id ?? `${run.ts}-${i}`"
        :run="run"
        @open-chat="run.sessionKey && emit('openChat', run.sessionKey)"
      />
    </div>

    <button
      v-if="runsHasMore && (runsScope === 'all' || runsJobId)"
      type="button"
      class="mt-4 w-full py-2 rounded-xl border border-glass-stroke hover:bg-white/5 text-sm disabled:opacity-40"
      :disabled="runsLoadingMore"
      @click="emit('loadMore')"
    >
      {{ runsLoadingMore ? '加载中…' : '加载更多' }}
    </button>
  </section>
</template>

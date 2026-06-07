<script setup lang="ts">
import CronJobCard from './CronJobCard.vue'
import type { CronJob, JobsEnabledFilter, JobsLastStatusFilter, JobsScheduleKindFilter, JobsSortBy, SortDir } from '../../types/cron'

const props = defineProps<{
  jobs: CronJob[]
  jobsTotal: number
  jobsHasMore: boolean
  jobsLoading: boolean
  jobsLoadingMore: boolean
  jobsQuery: string
  jobsEnabledFilter: JobsEnabledFilter
  jobsScheduleKindFilter: JobsScheduleKindFilter
  jobsLastStatusFilter: JobsLastStatusFilter
  jobsSortBy: JobsSortBy
  jobsSortDir: SortDir
  selectedJobId: string | null
  busy: boolean
}>()

const emit = defineEmits<{
  'update:jobsQuery': [value: string]
  'update:jobsEnabledFilter': [value: JobsEnabledFilter]
  'update:jobsScheduleKindFilter': [value: JobsScheduleKindFilter]
  'update:jobsLastStatusFilter': [value: JobsLastStatusFilter]
  'update:jobsSortBy': [value: JobsSortBy]
  'update:jobsSortDir': [value: SortDir]
  loadMore: []
  resetFilters: []
  select: [job: CronJob]
  edit: [job: CronJob]
  clone: [job: CronJob]
  toggle: [job: CronJob, enabled: boolean]
  run: [job: CronJob, mode: 'force' | 'due']
  history: [job: CronJob]
  remove: [job: CronJob]
}>()

const hasActiveFilters = () =>
  props.jobsQuery.trim().length > 0 ||
  props.jobsEnabledFilter !== 'all' ||
  props.jobsScheduleKindFilter !== 'all' ||
  props.jobsLastStatusFilter !== 'all' ||
  props.jobsSortBy !== 'nextRunAtMs' ||
  props.jobsSortDir !== 'asc'
</script>

<template>
  <section class="rounded-2xl border border-glass-stroke bg-surface-container-low p-4">
    <div class="flex items-start justify-between gap-3 mb-4">
      <div>
        <h2 class="font-medium">定时任务</h2>
        <p class="text-xs text-on-surface-variant mt-1">管理 Gateway 上的 Cron 作业</p>
      </div>
      <span class="text-xs text-on-surface-variant">显示 {{ jobs.length }} / {{ jobsTotal }}</span>
    </div>

    <details class="mb-4" :open="hasActiveFilters()">
      <summary class="text-sm text-on-surface-variant cursor-pointer mb-3">筛选与排序</summary>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <label class="block text-xs">
          <span class="text-on-surface-variant">搜索</span>
          <input
            class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none focus:border-electric-pink/50"
            :value="jobsQuery"
            placeholder="按名称搜索…"
            @input="emit('update:jobsQuery', ($event.target as HTMLInputElement).value)"
            @change="emit('resetFilters')"
          />
        </label>
        <label class="block text-xs">
          <span class="text-on-surface-variant">启用状态</span>
          <select
            class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
            :value="jobsEnabledFilter"
            @change="emit('update:jobsEnabledFilter', ($event.target as HTMLSelectElement).value as JobsEnabledFilter); emit('resetFilters')"
          >
            <option value="all">全部</option>
            <option value="enabled">已启用</option>
            <option value="disabled">已禁用</option>
          </select>
        </label>
        <label class="block text-xs">
          <span class="text-on-surface-variant">调度类型</span>
          <select
            class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
            :value="jobsScheduleKindFilter"
            @change="emit('update:jobsScheduleKindFilter', ($event.target as HTMLSelectElement).value as JobsScheduleKindFilter); emit('resetFilters')"
          >
            <option value="all">全部</option>
            <option value="at">一次性</option>
            <option value="every">间隔</option>
            <option value="cron">Cron 表达式</option>
          </select>
        </label>
        <label class="block text-xs">
          <span class="text-on-surface-variant">上次状态</span>
          <select
            class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
            :value="jobsLastStatusFilter"
            @change="emit('update:jobsLastStatusFilter', ($event.target as HTMLSelectElement).value as JobsLastStatusFilter); emit('resetFilters')"
          >
            <option value="all">全部</option>
            <option value="ok">成功</option>
            <option value="error">失败</option>
            <option value="skipped">跳过</option>
            <option value="unknown">未知</option>
          </select>
        </label>
        <label class="block text-xs">
          <span class="text-on-surface-variant">排序字段</span>
          <select
            class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
            :value="jobsSortBy"
            @change="emit('update:jobsSortBy', ($event.target as HTMLSelectElement).value as JobsSortBy); emit('resetFilters')"
          >
            <option value="nextRunAtMs">下次运行</option>
            <option value="lastRunAtMs">上次运行</option>
            <option value="name">名称</option>
          </select>
        </label>
        <label class="block text-xs">
          <span class="text-on-surface-variant">排序方向</span>
          <select
            class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
            :value="jobsSortDir"
            @change="emit('update:jobsSortDir', ($event.target as HTMLSelectElement).value as SortDir); emit('resetFilters')"
          >
            <option value="asc">升序</option>
            <option value="desc">降序</option>
          </select>
        </label>
      </div>
    </details>

    <div v-if="jobsLoading && jobs.length === 0" class="text-sm text-on-surface-variant py-8 text-center">
      加载任务中…
    </div>
    <div v-else-if="jobs.length === 0" class="text-sm text-on-surface-variant py-8 text-center">
      {{ hasActiveFilters() ? '没有匹配的任务' : '暂无定时任务' }}
    </div>
    <div v-else class="space-y-3">
      <CronJobCard
        v-for="job in jobs"
        :key="job.id"
        :job="job"
        :selected="selectedJobId === job.id"
        :busy="busy"
        @select="emit('select', job)"
        @edit="emit('edit', job)"
        @clone="emit('clone', job)"
        @toggle="(enabled) => emit('toggle', job, enabled)"
        @run="(mode) => emit('run', job, mode)"
        @history="emit('history', job)"
        @remove="emit('remove', job)"
      />
    </div>

    <button
      v-if="jobsHasMore"
      type="button"
      class="mt-4 w-full py-2 rounded-xl border border-glass-stroke hover:bg-white/5 text-sm disabled:opacity-40"
      :disabled="jobsLoading || jobsLoadingMore"
      @click="emit('loadMore')"
    >
      {{ jobsLoadingMore ? '加载中…' : '加载更多' }}
    </button>
  </section>
</template>

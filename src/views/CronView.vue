<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useCron } from '../composables/useCron'
import { quickCreateToForm } from '../lib/cronForm'
import { useGatewayInject } from '../composables/gatewayInjection'
import CronStatusBar from '../components/cron/CronStatusBar.vue'
import CronJobList from '../components/cron/CronJobList.vue'
import CronJobForm from '../components/cron/CronJobForm.vue'
import CronRunHistory from '../components/cron/CronRunHistory.vue'
import CronQuickCreateModal from '../components/cron/CronQuickCreateModal.vue'
import ConnectionBanner from '../components/ConnectionBanner.vue'

const router = useRouter()
const gateway = useGatewayInject()
const gatewayStatus = gateway.status
const gatewayError = gateway.connectError
const {
  cronStatus,
  jobs,
  jobsTotal,
  jobsHasMore,
  jobsLoading,
  jobsLoadingMore,
  jobsQuery,
  jobsEnabledFilter,
  jobsScheduleKindFilter,
  jobsLastStatusFilter,
  jobsSortBy,
  jobsSortDir,
  runs,
  runsTotal,
  runsHasMore,
  runsLoading,
  runsLoadingMore,
  runsScope,
  runsJobId,
  runsQuery,
  runsStatuses,
  runsDeliveryStatuses,
  runsSortDir,
  editingJobId,
  form,
  fieldErrors,
  formCollapsed,
  busy,
  error,
  quickCreateOpen,
  quickCreateStep,
  quickCreateDraft,
  channels,
  channelLabels,
  agents,
  refreshAll,
  loadJobs,
  loadRuns,
  resetForm,
  startNewJob,
  editJob,
  cloneJob,
  selectJobRuns,
  updateForm,
  saveJob,
  toggleJob,
  runJob,
  removeJob,
  submitQuickCreate,
  openQuickCreate,
} = useCron()

let jobsFilterTimer: ReturnType<typeof setTimeout> | null = null

function applyJobsFilters() {
  if (jobsFilterTimer) clearTimeout(jobsFilterTimer)
  jobsFilterTimer = setTimeout(() => {
    void loadJobs({ tableFilters: true })
  }, 300)
}

function openChat(sessionKey: string) {
  void router.push({ path: '/chat', query: { session: sessionKey } })
}

function onQuickCreateAdvanced() {
  form.value = quickCreateToForm(quickCreateDraft.value)
  formCollapsed.value = false
  quickCreateOpen.value = false
  quickCreateStep.value = 'what'
}

function closeQuickCreate() {
  quickCreateOpen.value = false
}
</script>

<template>
  <div class="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
    <header class="shrink-0 border-b border-glass-stroke px-6 py-4 bg-background/80 backdrop-blur-md">
      <div class="flex items-center gap-2 text-sm text-on-surface-variant">
        <span>硅基干警</span>
        <span>›</span>
        <span class="text-on-surface font-medium">定时任务</span>
      </div>
    </header>

    <ConnectionBanner
      :status="gatewayStatus"
      :error="gatewayError"
      @open-settings="gateway.openSettings"
    />

    <div class="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
      <CronStatusBar
        :status="cronStatus"
        :loading="jobsLoading"
        :error="error"
        @refresh="refreshAll"
        @new-job="startNewJob"
        @quick-create="openQuickCreate"
      />

      <div class="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-6 items-start">
        <div class="space-y-6 min-w-0">
          <CronJobList
            :jobs="jobs"
            :jobs-total="jobsTotal"
            :jobs-has-more="jobsHasMore"
            :jobs-loading="jobsLoading"
            :jobs-loading-more="jobsLoadingMore"
            :jobs-query="jobsQuery"
            :jobs-enabled-filter="jobsEnabledFilter"
            :jobs-schedule-kind-filter="jobsScheduleKindFilter"
            :jobs-last-status-filter="jobsLastStatusFilter"
            :jobs-sort-by="jobsSortBy"
            :jobs-sort-dir="jobsSortDir"
            :selected-job-id="runsJobId"
            :busy="busy"
            @update:jobs-query="(v) => { jobsQuery = v; applyJobsFilters() }"
            @update:jobs-enabled-filter="(v) => { jobsEnabledFilter = v; applyJobsFilters() }"
            @update:jobs-schedule-kind-filter="(v) => { jobsScheduleKindFilter = v; applyJobsFilters() }"
            @update:jobs-last-status-filter="(v) => { jobsLastStatusFilter = v; applyJobsFilters() }"
            @update:jobs-sort-by="(v) => { jobsSortBy = v; applyJobsFilters() }"
            @update:jobs-sort-dir="(v) => { jobsSortDir = v; applyJobsFilters() }"
            @load-more="() => loadJobs({ append: true, tableFilters: true })"
            @reset-filters="applyJobsFilters"
            @select="(job) => selectJobRuns(job.id)"
            @edit="editJob"
            @clone="cloneJob"
            @toggle="(job, enabled) => toggleJob(job, enabled)"
            @run="(job, mode) => runJob(job, mode)"
            @history="(job) => selectJobRuns(job.id)"
            @remove="removeJob"
          />

          <CronRunHistory
            :runs="runs"
            :runs-total="runsTotal"
            :runs-has-more="runsHasMore"
            :runs-loading="runsLoading"
            :runs-loading-more="runsLoadingMore"
            :runs-scope="runsScope"
            :runs-job-id="runsJobId"
            :runs-query="runsQuery"
            :runs-statuses="runsStatuses"
            :runs-delivery-statuses="runsDeliveryStatuses"
            :runs-sort-dir="runsSortDir"
            :jobs="jobs"
            @update:runs-scope="(v) => { runsScope = v }"
            @update:runs-job-id="(v) => { runsJobId = v }"
            @update:runs-query="(v) => { runsQuery = v }"
            @update:runs-statuses="(v) => { runsStatuses = v }"
            @update:runs-delivery-statuses="(v) => { runsDeliveryStatuses = v }"
            @update:runs-sort-dir="(v) => { runsSortDir = v }"
            @load-more="() => loadRuns({ append: true })"
            @apply-filters="() => loadRuns()"
            @open-chat="openChat"
          />
        </div>

        <CronJobForm
          :form="form"
          :field-errors="fieldErrors"
          :editing-job-id="editingJobId"
          :collapsed="formCollapsed"
          :busy="busy"
          :channels="channels"
          :channel-labels="channelLabels"
          :agents="agents"
          @update="updateForm"
          @save="() => saveJob()"
          @cancel="resetForm"
          @toggle-collapsed="formCollapsed = !formCollapsed"
        />
      </div>
    </div>

    <CronQuickCreateModal
      :open="quickCreateOpen"
      :step="quickCreateStep"
      :draft="quickCreateDraft"
      :busy="busy"
      @close="closeQuickCreate"
      @update:step="(s) => { quickCreateStep = s }"
      @update:draft="(p) => { quickCreateDraft = { ...quickCreateDraft, ...p } }"
      @create="submitQuickCreate"
      @advanced="onQuickCreateAdvanced"
    />
  </div>
</template>

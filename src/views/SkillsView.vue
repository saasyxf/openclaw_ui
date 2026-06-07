<script setup lang="ts">
import { watch } from 'vue'
import { useSkills } from '../composables/useSkills'
import { useGatewayInject } from '../composables/gatewayInjection'
import ConnectionBanner from '../components/ConnectionBanner.vue'
import SkillsStatusBar from '../components/skills/SkillsStatusBar.vue'
import SkillsFilters from '../components/skills/SkillsFilters.vue'
import SkillsList from '../components/skills/SkillsList.vue'
import SkillDetailDrawer from '../components/skills/SkillDetailDrawer.vue'
import ClawHubPanel from '../components/skills/ClawHubPanel.vue'

const gateway = useGatewayInject()
const gatewayStatus = gateway.status
const gatewayError = gateway.connectError
const isConnected = gateway.isConnected

const {
  report,
  loading,
  error,
  filter,
  statusFilter,
  busyKey,
  skillEdits,
  skillMessages,
  selectedSkillKey,
  selectedSkill,
  rightTab,
  stats,
  clawhubQuery,
  clawhubResults,
  clawhubSearchLoading,
  clawhubSearchError,
  clawhubDetail,
  clawhubDetailSlug,
  clawhubDetailLoading,
  clawhubDetailError,
  clawhubInstallSlug,
  clawhubInstallMessage,
  clawhubVerdicts,
  skillCardContents,
  skillCardLoadingKey,
  skillCardErrors,
  loadSkills,
  toggleEnabled,
  saveApiKey,
  installDependency,
  updateSkillEdit,
  selectSkill,
  loadSkillCard,
  setClawHubQuery,
  loadClawHubDetail,
  closeClawHubDetail,
  installFromClawHub,
} = useSkills()

watch(selectedSkillKey, (key) => {
  if (!key) return
  const skill = report.value?.skills.find((s) => s.skillKey === key)
  if (skill?.skillCard?.present && !skillCardContents.value[key]) {
    void loadSkillCard(key)
  }
})
</script>

<template>
  <div class="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
    <header class="shrink-0 border-b border-glass-stroke px-6 py-4 bg-background/80 backdrop-blur-md">
      <div class="flex items-center gap-2 text-sm text-on-surface-variant">
        <span>硅基干警</span>
        <span>›</span>
        <span class="text-on-surface font-medium">技能</span>
      </div>
    </header>

    <ConnectionBanner
      :status="gatewayStatus"
      :error="gatewayError"
      @open-settings="gateway.openSettings"
    />

    <div class="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
      <SkillsStatusBar
        :stats="stats"
        :loading="loading"
        :error="error"
        @refresh="() => loadSkills({ clearMessages: true })"
      />

      <div class="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-6 items-start">
        <div class="space-y-4 min-w-0">
          <SkillsFilters
            :filter="filter"
            :status-filter="statusFilter"
            @update:filter="(v) => { filter = v }"
            @update:status-filter="(v) => { statusFilter = v }"
          />

          <SkillsList
            :skills="report?.skills ?? []"
            :filter="filter"
            :status-filter="statusFilter"
            :selected-skill-key="selectedSkillKey"
            :busy-key="busyKey"
            :skill-messages="skillMessages"
            :loading="loading"
            :connected="isConnected"
            @select="selectSkill"
            @toggle-enabled="(key, enabled) => toggleEnabled(key, enabled)"
          />
        </div>

        <div class="space-y-4 min-w-0">
          <div class="flex gap-1 p-1 rounded-xl bg-surface-container border border-glass-stroke">
            <button
              type="button"
              class="flex-1 px-3 py-1.5 rounded-lg text-xs transition-colors"
              :class="rightTab === 'detail' ? 'bg-white/10 text-on-surface' : 'text-on-surface-variant hover:text-on-surface'"
              @click="rightTab = 'detail'"
            >
              技能详情
            </button>
            <button
              type="button"
              class="flex-1 px-3 py-1.5 rounded-lg text-xs transition-colors"
              :class="rightTab === 'clawhub' ? 'bg-white/10 text-on-surface' : 'text-on-surface-variant hover:text-on-surface'"
              @click="rightTab = 'clawhub'"
            >
              浏览 ClawHub
            </button>
          </div>

          <SkillDetailDrawer
            v-show="rightTab === 'detail'"
            :skill="selectedSkill"
            :busy="busyKey === selectedSkillKey"
            :connected="isConnected"
            :api-key-value="selectedSkillKey ? (skillEdits[selectedSkillKey] ?? '') : ''"
            :message="selectedSkillKey ? skillMessages[selectedSkillKey] : undefined"
            :skill-card-content="selectedSkillKey ? skillCardContents[selectedSkillKey] : undefined"
            :skill-card-loading="skillCardLoadingKey === selectedSkillKey"
            :skill-card-error="selectedSkillKey ? skillCardErrors[selectedSkillKey] : undefined"
            :clawhub-verdicts="clawhubVerdicts"
            @toggle-enabled="(enabled) => selectedSkillKey && toggleEnabled(selectedSkillKey, enabled)"
            @save-api-key="() => selectedSkillKey && saveApiKey(selectedSkillKey)"
            @install-dependency="(name, installId) => selectedSkillKey && installDependency(selectedSkillKey, name, installId)"
            @update-api-key="(v) => selectedSkillKey && updateSkillEdit(selectedSkillKey, v)"
            @load-skill-card="() => selectedSkillKey && loadSkillCard(selectedSkillKey)"
          />

          <ClawHubPanel
            v-show="rightTab === 'clawhub'"
            :query="clawhubQuery"
            :results="clawhubResults"
            :search-loading="clawhubSearchLoading"
            :search-error="clawhubSearchError"
            :detail="clawhubDetail"
            :detail-slug="clawhubDetailSlug"
            :detail-loading="clawhubDetailLoading"
            :detail-error="clawhubDetailError"
            :install-slug="clawhubInstallSlug"
            :install-message="clawhubInstallMessage"
            @update:query="setClawHubQuery"
            @select-detail="loadClawHubDetail"
            @close-detail="closeClawHubDetail"
            @install="installFromClawHub"
          />
        </div>
      </div>
    </div>
  </div>
</template>

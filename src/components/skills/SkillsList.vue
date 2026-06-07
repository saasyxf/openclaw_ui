<script setup lang="ts">
import { computed } from 'vue'
import { filterSkills } from '../../lib/skillFormat'
import type { SkillMessageMap, SkillStatusEntry, SkillsStatusFilter } from '../../types/skills'
import SkillRow from './SkillRow.vue'

const props = defineProps<{
  skills: SkillStatusEntry[]
  filter: string
  statusFilter: SkillsStatusFilter
  selectedSkillKey: string | null
  busyKey: string | null
  skillMessages: SkillMessageMap
  loading: boolean
  connected: boolean
}>()

const emit = defineEmits<{
  select: [skillKey: string]
  toggleEnabled: [skillKey: string, enabled: boolean]
}>()

const filtered = computed(() =>
  filterSkills(props.skills, props.filter, props.statusFilter),
)
</script>

<template>
  <section class="rounded-2xl border border-glass-stroke bg-surface-container-low p-4 space-y-3">
    <div class="flex items-center justify-between">
      <h2 class="text-sm font-medium">已安装技能</h2>
      <span class="text-xs text-on-surface-variant">{{ filtered.length }} / {{ skills.length }}</span>
    </div>

    <div v-if="loading && skills.length === 0" class="py-12 text-center text-sm text-on-surface-variant">
      加载中…
    </div>

    <div v-else-if="filtered.length === 0" class="py-12 text-center text-sm text-on-surface-variant">
      没有匹配的技能
    </div>

    <div v-else class="space-y-2 max-h-[calc(100vh-320px)] overflow-y-auto custom-scrollbar">
      <SkillRow
        v-for="skill in filtered"
        :key="skill.skillKey"
        :skill="skill"
        :selected="skill.skillKey === selectedSkillKey"
        :busy="busyKey === skill.skillKey"
        :connected="connected"
        :message="skillMessages[skill.skillKey]"
        @select="emit('select', skill.skillKey)"
        @toggle-enabled="(enabled) => emit('toggleEnabled', skill.skillKey, enabled)"
      />
    </div>
  </section>
</template>

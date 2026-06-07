<script setup lang="ts">
import { skillStatusClass, skillStatusLabel } from '../../lib/skillFormat'
import type { SkillMessage, SkillStatusEntry } from '../../types/skills'
import SkillToggle from './SkillToggle.vue'

const props = defineProps<{
  skill: SkillStatusEntry
  selected: boolean
  busy: boolean
  connected: boolean
  message?: SkillMessage
}>()

const emit = defineEmits<{
  select: []
  toggleEnabled: [enabled: boolean]
}>()

function onToggle() {
  if (props.skill.always) return
  emit('toggleEnabled', props.skill.disabled)
}
</script>

<template>
  <div
    class="w-full rounded-xl border transition-colors"
    :class="
      selected
        ? 'border-electric-pink/40 bg-electric-pink/10'
        : 'border-glass-stroke bg-surface-container-low hover:bg-white/5'
    "
  >
    <div class="flex items-center gap-3 px-4 py-3">
      <button
        type="button"
        class="flex flex-1 min-w-0 items-start gap-3 text-left"
        @click="emit('select')"
      >
        <span class="text-xl shrink-0">{{ skill.emoji || '🧩' }}</span>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-medium text-sm truncate">{{ skill.name }}</span>
            <span
              class="inline-flex px-2 py-0.5 rounded-full text-[10px] border shrink-0"
              :class="skillStatusClass(skill)"
            >
              {{ skillStatusLabel(skill) }}
            </span>
            <span
              v-if="busy"
              class="text-[10px] text-on-surface-variant"
            >
              处理中…
            </span>
          </div>
          <p class="text-xs text-on-surface-variant mt-1 line-clamp-2">
            {{ skill.description || '无描述' }}
          </p>
          <div class="flex items-center gap-2 mt-1.5 text-[10px] text-on-surface-variant">
            <span>{{ skill.source }}</span>
            <span v-if="skill.bundled">· 内置</span>
            <span v-if="skill.always">· 始终启用</span>
          </div>
          <p
            v-if="message"
            class="mt-2 text-[11px]"
            :class="message.kind === 'success' ? 'text-green-400' : 'text-red-400'"
          >
            {{ message.message }}
          </p>
        </div>
      </button>

      <div
        class="flex shrink-0 items-center justify-center rounded-xl px-1 py-2"
        style="min-width: 52px"
      >
        <SkillToggle
          :enabled="!skill.disabled"
          :disabled="busy || !connected || skill.always"
          size="sm"
          @toggle="onToggle"
        />
      </div>

      <button
        type="button"
        class="shrink-0 self-center text-on-surface-variant hover:text-on-surface"
        aria-label="查看详情"
        @click="emit('select')"
      >
        <span class="material-symbols-outlined text-base">chevron_right</span>
      </button>
    </div>
  </div>
</template>

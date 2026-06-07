<script setup lang="ts">
import { computed } from 'vue'
import {
  clawhubVerdictKey,
  formatMissingRequirements,
  skillStatusClass,
  skillStatusLabel,
} from '../../lib/skillFormat'
import type { ClawHubSkillSecurityVerdict, SkillMessage, SkillStatusEntry } from '../../types/skills'
import SkillMarkdownPanel from './SkillMarkdownPanel.vue'
import SkillToggle from './SkillToggle.vue'

const props = defineProps<{
  skill: SkillStatusEntry | null
  busy: boolean
  connected: boolean
  apiKeyValue: string
  message?: SkillMessage
  skillCardContent?: string
  skillCardLoading: boolean
  skillCardError?: string
  clawhubVerdicts: Record<string, ClawHubSkillSecurityVerdict>
}>()

const emit = defineEmits<{
  toggleEnabled: [enabled: boolean]
  saveApiKey: []
  installDependency: [name: string, installId: string]
  updateApiKey: [value: string]
  loadSkillCard: []
}>()

const missingItems = computed(() =>
  props.skill ? formatMissingRequirements(props.skill) : [],
)

const clawhubVerdict = computed(() => {
  const link = props.skill?.clawhub
  if (!link || link.status !== 'linked' || !link.valid) return null
  return props.clawhubVerdicts[
    clawhubVerdictKey({
      registry: link.registry,
      slug: link.slug,
      version: link.installedVersion,
    })
  ] ?? null
})

function onToggle() {
  if (!props.skill || props.skill.always) return
  emit('toggleEnabled', props.skill.disabled)
}
</script>

<template>
  <section
    v-if="skill"
    class="rounded-2xl border border-glass-stroke bg-surface-container-low p-4 space-y-4 sticky top-0"
  >
    <div class="flex items-start gap-3">
      <span class="text-3xl">{{ skill.emoji || '🧩' }}</span>
      <div class="flex-1 min-w-0">
        <h2 class="font-semibold text-lg">{{ skill.name }}</h2>
        <p class="text-xs text-on-surface-variant font-mono mt-0.5">{{ skill.skillKey }}</p>
        <div class="flex items-center gap-2 mt-2 flex-wrap">
          <span
            class="inline-flex px-2 py-0.5 rounded-full text-xs border"
            :class="skillStatusClass(skill)"
          >
            {{ skillStatusLabel(skill) }}
          </span>
          <span class="text-xs text-on-surface-variant">{{ skill.source }}</span>
        </div>
      </div>
    </div>

    <p class="text-sm text-on-surface-variant">{{ skill.description || '无描述' }}</p>

    <div v-if="skill.homepage" class="text-xs">
      <a
        :href="skill.homepage"
        target="_blank"
        rel="noopener noreferrer"
        class="text-electric-pink hover:underline"
      >
        主页
      </a>
    </div>

    <div class="rounded-xl border border-glass-stroke bg-surface-container p-4 space-y-3">
      <div class="flex items-center justify-between gap-4">
        <div>
          <div class="text-sm font-medium">启用技能</div>
          <p class="text-xs text-on-surface-variant mt-1">
            {{
              skill.always
                ? '此技能为始终启用，无法关闭'
                : skill.disabled
                  ? '当前已停用，打开开关以启用'
                  : '当前已启用，关闭开关以停用'
            }}
          </p>
        </div>
        <SkillToggle
          :enabled="!skill.disabled"
          :disabled="busy || !connected || skill.always"
          size="md"
          @toggle="onToggle"
        />
      </div>
      <p v-if="!connected" class="text-xs text-amber-400">请先连接 Gateway 后再操作</p>
    </div>

    <div v-if="skill.primaryEnv" class="space-y-2 border-t border-glass-stroke pt-3">
      <label class="text-sm block">API Key（{{ skill.primaryEnv }}）</label>
      <div class="flex gap-2">
        <input
          type="password"
          class="flex-1 bg-surface-container border border-glass-stroke rounded-xl px-3 py-2 text-sm outline-none"
          :value="apiKeyValue"
          :placeholder="`输入 ${skill.primaryEnv}`"
          :disabled="busy"
          @input="emit('updateApiKey', ($event.target as HTMLInputElement).value)"
        />
        <button
          type="button"
          class="px-3 py-2 rounded-xl bg-electric-pink hover:bg-primary-container text-white text-sm disabled:opacity-40"
          :disabled="busy"
          @click="emit('saveApiKey')"
        >
          保存
        </button>
      </div>
    </div>

    <div v-if="missingItems.length > 0" class="space-y-1 border-t border-glass-stroke pt-3">
      <div class="text-[11px] text-on-surface-variant uppercase tracking-wider">缺失依赖</div>
      <ul class="text-xs text-red-400 space-y-1">
        <li v-for="item in missingItems" :key="item">{{ item }}</li>
      </ul>
    </div>

    <div v-if="skill.install.length > 0" class="space-y-2 border-t border-glass-stroke pt-3">
      <div class="text-[11px] text-on-surface-variant uppercase tracking-wider">安装依赖</div>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="opt in skill.install"
          :key="opt.id"
          type="button"
          class="px-3 py-1.5 rounded-lg border border-glass-stroke text-xs hover:bg-white/5 disabled:opacity-40"
          :disabled="busy"
          @click="emit('installDependency', skill.name, opt.id)"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <div v-if="skill.clawhub?.status === 'linked' && skill.clawhub.valid" class="border-t border-glass-stroke pt-3 space-y-1">
      <div class="text-[11px] text-on-surface-variant uppercase tracking-wider">ClawHub</div>
      <p class="text-xs text-on-surface-variant">
        {{ skill.clawhub.slug }} @ {{ skill.clawhub.installedVersion }}
      </p>
      <p
        v-if="clawhubVerdict"
        class="text-xs"
        :class="clawhubVerdict.ok ? 'text-green-400' : 'text-amber-400'"
      >
        安全审计：{{ clawhubVerdict.decision }}
      </p>
    </div>

    <div v-if="skill.skillCard?.present" class="border-t border-glass-stroke pt-3">
      <button
        type="button"
        class="mb-2 text-xs text-electric-pink hover:underline"
        :disabled="skillCardLoading"
        @click="emit('loadSkillCard')"
      >
        {{ skillCardContent ? '重新加载' : '查看' }} SKILL.md
      </button>
      <SkillMarkdownPanel
        :content="skillCardContent"
        :loading="skillCardLoading"
        :error="skillCardError"
      />
    </div>

    <p
      v-if="message"
      class="text-xs"
      :class="message.kind === 'success' ? 'text-green-400' : 'text-red-400'"
    >
      {{ message.message }}
    </p>
  </section>

  <section
    v-else
    class="rounded-2xl border border-dashed border-glass-stroke bg-surface-container-low/50 p-8 text-center text-sm text-on-surface-variant"
  >
    选择左侧技能查看详情
  </section>
</template>

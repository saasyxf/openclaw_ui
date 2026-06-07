<script setup lang="ts">
import type { CronQuickCreateDraft } from '../../types/cron'

defineProps<{
  open: boolean
  step: 'what' | 'when' | 'how'
  draft: CronQuickCreateDraft
  busy: boolean
}>()

const emit = defineEmits<{
  close: []
  'update:step': [step: 'what' | 'when' | 'how']
  'update:draft': [patch: Partial<CronQuickCreateDraft>]
  create: []
  advanced: []
}>()

const steps: Array<'what' | 'when' | 'how'> = ['what', 'when', 'how']
const stepLabels = { what: '做什么', when: '何时', how: '如何' }

const schedules = [
  { id: 'every-morning', label: '每天早上', icon: '🌅' },
  { id: 'every-evening', label: '每天晚上', icon: '🌙' },
  { id: 'hourly', label: '每小时', icon: '🔄' },
  { id: 'weekdays', label: '工作日', icon: '📅' },
  { id: 'weekly', label: '每周', icon: '📆' },
  { id: 'once', label: '一次性', icon: '⚡' },
] as const

const deliveries = [
  { id: 'notify', label: '通知我', desc: '独立会话 + 推送' },
  { id: 'silent', label: '静默', desc: '主会话，不推送' },
  { id: 'isolated', label: '独立静默', desc: '独立会话，不推送' },
] as const
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
    @click.self="emit('close')"
  >
    <div class="w-full max-w-lg rounded-2xl border border-glass-stroke bg-surface-container-low shadow-2xl overflow-hidden">
      <div class="px-5 py-4 border-b border-glass-stroke flex items-center justify-between">
        <h2 class="font-medium flex items-center gap-2">
          <span class="material-symbols-outlined text-electric-pink">bolt</span>
          快速创建定时任务
        </h2>
        <button type="button" class="p-1 rounded-lg hover:bg-white/5" @click="emit('close')">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>

      <div class="px-5 py-3 flex gap-2 border-b border-glass-stroke">
        <button
          v-for="s in steps"
          :key="s"
          type="button"
          class="flex-1 py-1.5 rounded-lg text-xs transition-colors"
          :class="step === s ? 'bg-electric-pink/20 text-electric-pink' : 'text-on-surface-variant hover:bg-white/5'"
          @click="emit('update:step', s)"
        >
          {{ stepLabels[s] }}
        </button>
      </div>

      <div class="px-5 py-4 space-y-4 max-h-[60vh] overflow-y-auto custom-scrollbar">
        <template v-if="step === 'what'">
          <label class="block text-xs">
            <span class="text-on-surface-variant">想让 Agent 做什么？</span>
            <textarea
              rows="4"
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none resize-y"
              :value="draft.prompt"
              placeholder="例如：每天早上给我一份新闻摘要"
              @input="emit('update:draft', { prompt: ($event.target as HTMLTextAreaElement).value })"
            />
          </label>
          <label class="block text-xs">
            <span class="text-on-surface-variant">任务名称（可选）</span>
            <input
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
              :value="draft.name"
              placeholder="新定时任务"
              @input="emit('update:draft', { name: ($event.target as HTMLInputElement).value })"
            />
          </label>
        </template>

        <template v-else-if="step === 'when'">
          <p class="text-xs text-on-surface-variant">选择运行频率</p>
          <div class="grid grid-cols-2 gap-2">
            <button
              v-for="item in schedules"
              :key="item.id"
              type="button"
              class="p-3 rounded-xl border text-left transition-colors"
              :class="draft.schedulePreset === item.id ? 'border-electric-pink/50 bg-electric-pink/10' : 'border-glass-stroke hover:bg-white/5'"
              @click="emit('update:draft', { schedulePreset: item.id })"
            >
              <span class="text-lg">{{ item.icon }}</span>
              <div class="text-sm mt-1">{{ item.label }}</div>
            </button>
          </div>
        </template>

        <template v-else>
          <p class="text-xs text-on-surface-variant">选择执行方式</p>
          <div class="space-y-2">
            <button
              v-for="item in deliveries"
              :key="item.id"
              type="button"
              class="w-full p-3 rounded-xl border text-left transition-colors"
              :class="draft.deliveryPreset === item.id ? 'border-electric-pink/50 bg-electric-pink/10' : 'border-glass-stroke hover:bg-white/5'"
              @click="emit('update:draft', { deliveryPreset: item.id })"
            >
              <div class="text-sm font-medium">{{ item.label }}</div>
              <div class="text-xs text-on-surface-variant mt-0.5">{{ item.desc }}</div>
            </button>
          </div>
        </template>
      </div>

      <div class="px-5 py-4 border-t border-glass-stroke flex gap-2">
        <button
          v-if="step !== 'what'"
          type="button"
          class="px-4 py-2 rounded-xl border border-glass-stroke hover:bg-white/5 text-sm"
          @click="emit('update:step', steps[steps.indexOf(step) - 1])"
        >
          上一步
        </button>
        <button
          v-if="step !== 'how'"
          type="button"
          class="flex-1 px-4 py-2 rounded-xl bg-electric-pink text-white text-sm font-medium"
          @click="emit('update:step', steps[steps.indexOf(step) + 1])"
        >
          下一步
        </button>
        <button
          v-else
          type="button"
          class="flex-1 px-4 py-2 rounded-xl bg-electric-pink text-white text-sm font-medium disabled:opacity-40"
          :disabled="busy || !draft.prompt.trim()"
          @click="emit('create')"
        >
          创建
        </button>
        <button
          type="button"
          class="px-4 py-2 rounded-xl border border-glass-stroke hover:bg-white/5 text-sm"
          @click="emit('advanced')"
        >
          高级
        </button>
      </div>
    </div>
  </div>
</template>

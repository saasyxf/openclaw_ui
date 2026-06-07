<script setup lang="ts">
import { computed } from 'vue'
import type { AgentInfo, CronFormState } from '../../types/cron'

const props = defineProps<{
  form: CronFormState
  fieldErrors: Partial<Record<keyof CronFormState, string>>
  editingJobId: string | null
  collapsed: boolean
  busy: boolean
  channels: string[]
  channelLabels: Record<string, string>
  agents: AgentInfo[]
}>()

const emit = defineEmits<{
  update: [patch: Partial<CronFormState>]
  save: []
  cancel: []
  toggleCollapsed: []
}>()

const title = computed(() => (props.editingJobId ? '编辑任务' : '新建任务'))
const showDelivery = computed(
  () => props.form.sessionTarget !== 'main' || props.form.payloadKind !== 'agentTurn',
)
</script>

<template>
  <section class="rounded-2xl border border-glass-stroke bg-surface-container-low overflow-hidden">
    <button
      type="button"
      class="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-white/5"
      @click="emit('toggleCollapsed')"
    >
      <div>
        <h2 class="font-medium">{{ title }}</h2>
        <p class="text-xs text-on-surface-variant mt-0.5">{{ collapsed ? '点击展开表单' : '配置任务详情' }}</p>
      </div>
      <span class="material-symbols-outlined text-on-surface-variant">
        {{ collapsed ? 'expand_more' : 'expand_less' }}
      </span>
    </button>

    <div v-if="!collapsed" class="px-4 pb-4 space-y-4 border-t border-glass-stroke">
      <div class="grid grid-cols-1 gap-3">
        <label class="block text-xs">
          <span class="text-on-surface-variant">任务名称 *</span>
          <input
            class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none focus:border-electric-pink/50"
            :value="form.name"
            @input="emit('update', { name: ($event.target as HTMLInputElement).value })"
          />
          <span v-if="fieldErrors.name" class="text-red-400 text-[11px]">{{ fieldErrors.name }}</span>
        </label>

        <label class="block text-xs">
          <span class="text-on-surface-variant">描述</span>
          <input
            class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
            :value="form.description"
            @input="emit('update', { description: ($event.target as HTMLInputElement).value })"
          />
        </label>

        <div class="grid grid-cols-2 gap-3">
          <label class="flex items-center gap-2 text-xs">
            <input type="checkbox" :checked="form.enabled" @change="emit('update', { enabled: ($event.target as HTMLInputElement).checked })" />
            启用
          </label>
          <label class="flex items-center gap-2 text-xs">
            <input type="checkbox" :checked="form.deleteAfterRun" @change="emit('update', { deleteAfterRun: ($event.target as HTMLInputElement).checked })" />
            运行后删除
          </label>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <label class="block text-xs">
            <span class="text-on-surface-variant">Agent</span>
            <select
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
              :value="form.agentId"
              @change="emit('update', { agentId: ($event.target as HTMLSelectElement).value })"
            >
              <option value="">默认</option>
              <option v-for="a in agents" :key="a.id" :value="a.id">{{ a.name || a.id }}</option>
            </select>
          </label>
          <label class="block text-xs">
            <span class="text-on-surface-variant">Session Key</span>
            <input
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
              :value="form.sessionKey"
              placeholder="可选"
              @input="emit('update', { sessionKey: ($event.target as HTMLInputElement).value })"
            />
          </label>
        </div>
      </div>

      <div class="space-y-3">
        <h3 class="text-sm font-medium text-on-surface">调度</h3>
        <label class="block text-xs">
          <span class="text-on-surface-variant">调度类型</span>
          <select
            class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
            :value="form.scheduleKind"
            @change="emit('update', { scheduleKind: ($event.target as HTMLSelectElement).value as CronFormState['scheduleKind'] })"
          >
            <option value="every">间隔</option>
            <option value="cron">Cron 表达式</option>
            <option value="at">一次性</option>
          </select>
        </label>

        <label v-if="form.scheduleKind === 'at'" class="block text-xs">
          <span class="text-on-surface-variant">运行时间 *</span>
          <input
            type="datetime-local"
            class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
            :value="form.scheduleAt"
            @input="emit('update', { scheduleAt: ($event.target as HTMLInputElement).value })"
          />
          <span v-if="fieldErrors.scheduleAt" class="text-red-400 text-[11px]">{{ fieldErrors.scheduleAt }}</span>
        </label>

        <div v-if="form.scheduleKind === 'every'" class="grid grid-cols-2 gap-3">
          <label class="block text-xs">
            <span class="text-on-surface-variant">间隔 *</span>
            <input
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
              :value="form.everyAmount"
              @input="emit('update', { everyAmount: ($event.target as HTMLInputElement).value })"
            />
            <span v-if="fieldErrors.everyAmount" class="text-red-400 text-[11px]">{{ fieldErrors.everyAmount }}</span>
          </label>
          <label class="block text-xs">
            <span class="text-on-surface-variant">单位</span>
            <select
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
              :value="form.everyUnit"
              @change="emit('update', { everyUnit: ($event.target as HTMLSelectElement).value as CronFormState['everyUnit'] })"
            >
              <option value="minutes">分钟</option>
              <option value="hours">小时</option>
              <option value="days">天</option>
            </select>
          </label>
        </div>

        <div v-if="form.scheduleKind === 'cron'" class="space-y-3">
          <label class="block text-xs">
            <span class="text-on-surface-variant">Cron 表达式 *</span>
            <input
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none font-code-label"
              :value="form.cronExpr"
              placeholder="0 7 * * *"
              @input="emit('update', { cronExpr: ($event.target as HTMLInputElement).value })"
            />
            <span v-if="fieldErrors.cronExpr" class="text-red-400 text-[11px]">{{ fieldErrors.cronExpr }}</span>
          </label>
          <label class="block text-xs">
            <span class="text-on-surface-variant">时区（可选）</span>
            <input
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
              :value="form.cronTz"
              placeholder="Asia/Shanghai"
              @input="emit('update', { cronTz: ($event.target as HTMLInputElement).value })"
            />
          </label>
          <label class="flex items-center gap-2 text-xs">
            <input type="checkbox" :checked="form.scheduleExact" @change="emit('update', { scheduleExact: ($event.target as HTMLInputElement).checked })" />
            精确时间（无抖动）
          </label>
          <div v-if="!form.scheduleExact" class="grid grid-cols-2 gap-3">
            <label class="block text-xs">
              <span class="text-on-surface-variant">抖动窗口</span>
              <input
                class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
                :value="form.staggerAmount"
                @input="emit('update', { staggerAmount: ($event.target as HTMLInputElement).value })"
              />
            </label>
            <label class="block text-xs">
              <span class="text-on-surface-variant">单位</span>
              <select
                class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
                :value="form.staggerUnit"
                @change="emit('update', { staggerUnit: ($event.target as HTMLSelectElement).value as CronFormState['staggerUnit'] })"
              >
                <option value="seconds">秒</option>
                <option value="minutes">分钟</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      <div class="space-y-3">
        <h3 class="text-sm font-medium text-on-surface">载荷</h3>
        <label class="block text-xs">
          <span class="text-on-surface-variant">类型</span>
          <select
            class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
            :value="form.payloadKind"
            @change="emit('update', { payloadKind: ($event.target as HTMLSelectElement).value as CronFormState['payloadKind'] })"
          >
            <option value="agentTurn">Agent 任务</option>
            <option value="systemEvent">系统事件</option>
          </select>
        </label>
        <label class="block text-xs">
          <span class="text-on-surface-variant">{{ form.payloadKind === 'systemEvent' ? '系统消息' : '任务提示词' }} *</span>
          <textarea
            rows="4"
            class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none resize-y min-h-[96px]"
            :value="form.payloadText"
            @input="emit('update', { payloadText: ($event.target as HTMLTextAreaElement).value })"
          />
          <span v-if="fieldErrors.payloadText" class="text-red-400 text-[11px]">{{ fieldErrors.payloadText }}</span>
        </label>
        <div v-if="form.payloadKind === 'agentTurn'" class="grid grid-cols-2 gap-3">
          <label class="block text-xs">
            <span class="text-on-surface-variant">模型（可选）</span>
            <input
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
              :value="form.payloadModel"
              @input="emit('update', { payloadModel: ($event.target as HTMLInputElement).value })"
            />
          </label>
          <label class="block text-xs">
            <span class="text-on-surface-variant">Thinking（可选）</span>
            <input
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
              :value="form.payloadThinking"
              @input="emit('update', { payloadThinking: ($event.target as HTMLInputElement).value })"
            />
          </label>
          <label class="block text-xs">
            <span class="text-on-surface-variant">超时（秒）</span>
            <input
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
              :value="form.timeoutSeconds"
              @input="emit('update', { timeoutSeconds: ($event.target as HTMLInputElement).value })"
            />
          </label>
          <label class="flex items-center gap-2 text-xs mt-6">
            <input type="checkbox" :checked="form.payloadLightContext" @change="emit('update', { payloadLightContext: ($event.target as HTMLInputElement).checked })" />
            轻量上下文
          </label>
        </div>
      </div>

      <div class="space-y-3">
        <h3 class="text-sm font-medium text-on-surface">会话与唤醒</h3>
        <div class="grid grid-cols-2 gap-3">
          <label class="block text-xs">
            <span class="text-on-surface-variant">Session Target</span>
            <select
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
              :value="form.sessionTarget"
              @change="emit('update', { sessionTarget: ($event.target as HTMLSelectElement).value as CronFormState['sessionTarget'] })"
            >
              <option value="isolated">isolated</option>
              <option value="main">main</option>
            </select>
          </label>
          <label class="block text-xs">
            <span class="text-on-surface-variant">Wake Mode</span>
            <select
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
              :value="form.wakeMode"
              @change="emit('update', { wakeMode: ($event.target as HTMLSelectElement).value as CronFormState['wakeMode'] })"
            >
              <option value="now">now</option>
              <option value="next-heartbeat">next-heartbeat</option>
            </select>
          </label>
        </div>
      </div>

      <div v-if="showDelivery" class="space-y-3">
        <h3 class="text-sm font-medium text-on-surface">投递</h3>
        <div class="grid grid-cols-2 gap-3">
          <label class="block text-xs">
            <span class="text-on-surface-variant">模式</span>
            <select
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
              :value="form.deliveryMode"
              @change="emit('update', { deliveryMode: ($event.target as HTMLSelectElement).value as CronFormState['deliveryMode'] })"
            >
              <option value="announce">announce</option>
              <option value="none">none</option>
              <option value="webhook">webhook</option>
            </select>
          </label>
          <label v-if="form.deliveryMode === 'announce'" class="block text-xs">
            <span class="text-on-surface-variant">渠道</span>
            <select
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
              :value="form.deliveryChannel"
              @change="emit('update', { deliveryChannel: ($event.target as HTMLSelectElement).value })"
            >
              <option v-for="ch in channels" :key="ch" :value="ch">
                {{ channelLabels[ch] || ch }}
              </option>
            </select>
          </label>
          <label v-if="form.deliveryMode !== 'none'" class="block text-xs col-span-2">
            <span class="text-on-surface-variant">{{ form.deliveryMode === 'webhook' ? 'Webhook URL' : '收件人' }}</span>
            <input
              class="mt-1 w-full rounded-lg border border-glass-stroke bg-void-black/40 px-3 py-2 text-sm outline-none"
              :value="form.deliveryTo"
              @input="emit('update', { deliveryTo: ($event.target as HTMLInputElement).value })"
            />
          </label>
        </div>
      </div>

      <div class="flex gap-2 pt-2">
        <button
          type="button"
          class="flex-1 px-4 py-2 rounded-xl bg-electric-pink hover:bg-primary-container text-white text-sm font-medium disabled:opacity-40"
          :disabled="busy"
          @click="emit('save')"
        >
          {{ editingJobId ? '保存修改' : '创建任务' }}
        </button>
        <button
          type="button"
          class="px-4 py-2 rounded-xl border border-glass-stroke hover:bg-white/5 text-sm"
          :disabled="busy"
          @click="emit('cancel')"
        >
          取消
        </button>
      </div>
    </div>
  </section>
</template>

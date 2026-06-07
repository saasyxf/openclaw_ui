<script setup lang="ts">
import type { SkillsStatusFilter } from '../../types/skills'

defineProps<{
  filter: string
  statusFilter: SkillsStatusFilter
}>()

const emit = defineEmits<{
  'update:filter': [value: string]
  'update:statusFilter': [value: SkillsStatusFilter]
}>()

const statusOptions: { value: SkillsStatusFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'ready', label: '就绪' },
  { value: 'missing', label: '缺失依赖' },
  { value: 'disabled', label: '已禁用' },
]
</script>

<template>
  <div class="flex flex-wrap items-center gap-3">
    <div class="flex-1 min-w-[200px]">
      <input
        type="search"
        class="w-full bg-surface-container border border-glass-stroke rounded-xl px-3 py-2 text-sm outline-none focus:border-electric-pink/50"
        placeholder="搜索技能名称、描述…"
        :value="filter"
        @input="emit('update:filter', ($event.target as HTMLInputElement).value)"
      />
    </div>

    <div class="flex flex-wrap gap-1">
      <button
        v-for="opt in statusOptions"
        :key="opt.value"
        type="button"
        class="px-3 py-1.5 rounded-lg text-xs border transition-colors"
        :class="
          statusFilter === opt.value
            ? 'bg-electric-pink/15 border-electric-pink/30 text-on-surface'
            : 'border-glass-stroke text-on-surface-variant hover:bg-white/5'
        "
        @click="emit('update:statusFilter', opt.value)"
      >
        {{ opt.label }}
      </button>
    </div>
  </div>
</template>

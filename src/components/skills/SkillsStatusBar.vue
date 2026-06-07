<script setup lang="ts">
defineProps<{
  stats: { total: number; ready: number; missing: number; disabled: number }
  loading: boolean
  error: string | null
}>()

const emit = defineEmits<{
  refresh: []
}>()
</script>

<template>
  <section class="rounded-2xl border border-glass-stroke bg-surface-container-low p-4 flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-wrap gap-6 text-sm">
      <div>
        <div class="text-[11px] text-on-surface-variant uppercase tracking-wider">技能总数</div>
        <div class="mt-1 font-medium">{{ stats.total }}</div>
      </div>
      <div>
        <div class="text-[11px] text-on-surface-variant uppercase tracking-wider">就绪</div>
        <div class="mt-1 font-medium text-green-400">{{ stats.ready }}</div>
      </div>
      <div>
        <div class="text-[11px] text-on-surface-variant uppercase tracking-wider">缺失依赖</div>
        <div class="mt-1 font-medium text-red-400">{{ stats.missing }}</div>
      </div>
      <div>
        <div class="text-[11px] text-on-surface-variant uppercase tracking-wider">已禁用</div>
        <div class="mt-1 font-medium">{{ stats.disabled }}</div>
      </div>
    </div>

    <button
      type="button"
      class="px-3 py-2 rounded-xl border border-glass-stroke hover:bg-white/5 text-sm"
      :disabled="loading"
      @click="emit('refresh')"
    >
      {{ loading ? '刷新中…' : '刷新' }}
    </button>

    <p v-if="error" class="w-full text-xs text-red-400">{{ error }}</p>
  </section>
</template>

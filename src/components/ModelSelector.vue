<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import type { ModelOption } from '../types/chat'

const props = defineProps<{
  options: ModelOption[]
  selectedValue: string
  selectedLabel: string
  disabled?: boolean
  loading?: boolean
}>()

const emit = defineEmits<{ select: [value: string] }>()

const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)
const menuRef = ref<HTMLElement | null>(null)
const menuStyle = ref<{ top: string; left: string; minWidth: string }>({
  top: '0px',
  left: '0px',
  minWidth: '240px',
})

function updateMenuPosition() {
  const trigger = triggerRef.value
  if (!trigger) return
  const rect = trigger.getBoundingClientRect()
  const menuHeight = menuRef.value?.offsetHeight ?? 0
  const gap = 6
  const viewportPadding = 8
  let top = rect.top - gap
  if (menuHeight > 0) {
    top = Math.max(viewportPadding, rect.top - menuHeight - gap)
  }
  menuStyle.value = {
    top: `${top}px`,
    left: `${Math.min(rect.right, window.innerWidth - viewportPadding)}px`,
    minWidth: `${Math.max(rect.width, 240)}px`,
  }
}

async function toggle() {
  if (props.disabled || props.loading) return
  open.value = !open.value
  if (open.value) {
    await nextTick()
    updateMenuPosition()
    await nextTick()
    updateMenuPosition()
  }
}

function close() {
  open.value = false
}

function pick(value: string) {
  if (props.disabled || value === props.selectedValue) {
    close()
    return
  }
  close()
  emit('select', value)
}

function onDocClick(event: MouseEvent) {
  if (!open.value) return
  const target = event.target as Node
  if (rootRef.value?.contains(target) || menuRef.value?.contains(target)) return
  close()
}

function onViewportChange() {
  if (open.value) updateMenuPosition()
}

watch(open, (isOpen) => {
  if (isOpen) {
    window.addEventListener('resize', onViewportChange)
    window.addEventListener('scroll', onViewportChange, true)
  } else {
    window.removeEventListener('resize', onViewportChange)
    window.removeEventListener('scroll', onViewportChange, true)
  }
})

onMounted(() => document.addEventListener('click', onDocClick))
onUnmounted(() => {
  document.removeEventListener('click', onDocClick)
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange, true)
})
</script>

<template>
  <div
    ref="rootRef"
    class="relative hidden sm:block"
  >
    <button
      ref="triggerRef"
      type="button"
      class="inline-flex items-center gap-0.5 max-w-[220px] px-2 py-1 rounded-lg text-[11px] text-on-surface-variant hover:bg-white/5 disabled:opacity-40 transition-colors"
      :disabled="disabled || loading"
      :title="selectedLabel"
      :aria-expanded="open"
      aria-haspopup="listbox"
      @click.stop="toggle"
    >
      <span class="truncate">{{ loading ? '加载模型…' : selectedLabel }}</span>
      <span
        class="material-symbols-outlined text-sm shrink-0 transition-transform"
        :class="open ? 'rotate-180' : ''"
      >
        expand_more
      </span>
    </button>

    <Teleport to="body">
      <div
        v-if="open"
        ref="menuRef"
        class="fixed z-[200] max-w-[min(320px,calc(100vw-1rem))] max-h-[min(280px,calc(100vh-1rem))] overflow-y-auto custom-scrollbar rounded-xl border border-glass-stroke bg-surface-container shadow-xl py-1 -translate-x-full"
        :style="menuStyle"
        role="listbox"
        aria-label="选择模型"
        @click.stop
      >
        <div class="px-3 py-1.5 text-[10px] uppercase tracking-wider text-on-surface-variant">
          模型
        </div>
        <button
          v-for="opt in options"
          :key="opt.value || '__default__'"
          type="button"
          role="option"
          class="w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-white/5 transition-colors"
          :class="opt.value === selectedValue ? 'text-electric-pink bg-electric-pink/5' : 'text-on-surface'"
          :aria-selected="opt.value === selectedValue"
          @click="pick(opt.value)"
        >
          <span class="truncate">{{ opt.label }}</span>
          <span
            v-if="opt.value === selectedValue"
            class="material-symbols-outlined text-sm shrink-0"
          >
            check
          </span>
        </button>
      </div>
    </Teleport>
  </div>
</template>

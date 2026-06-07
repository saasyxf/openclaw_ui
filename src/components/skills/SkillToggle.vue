<script setup lang="ts">
defineProps<{
  enabled: boolean
  disabled?: boolean
  size?: 'sm' | 'md'
}>()

const emit = defineEmits<{
  toggle: []
}>()
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="enabled"
    :aria-label="enabled ? '已启用，点击停用' : '已停用，点击启用'"
    class="skill-toggle"
    :class="{
      'skill-toggle--on': enabled,
      'skill-toggle--off': !enabled,
      'skill-toggle--sm': size === 'sm',
      'skill-toggle--md': size !== 'sm',
      'skill-toggle--disabled': disabled,
    }"
    :disabled="disabled"
    @click.stop="emit('toggle')"
  >
    <span class="skill-toggle__thumb" />
  </button>
</template>

<style scoped>
.skill-toggle {
  position: relative;
  display: inline-block;
  flex-shrink: 0;
  margin: 0;
  padding: 0;
  border-radius: 9999px;
  border: 1px solid var(--color-glass-stroke);
  background: color-mix(in srgb, var(--color-on-surface-variant) 35%, transparent);
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;
  vertical-align: middle;
}

.skill-toggle--sm {
  width: 44px;
  height: 24px;
  min-width: 44px;
  min-height: 24px;
}

.skill-toggle--md {
  width: 52px;
  height: 28px;
  min-width: 52px;
  min-height: 28px;
}

.skill-toggle--on {
  background: var(--color-electric-pink);
  border-color: color-mix(in srgb, var(--color-electric-pink) 70%, white);
  box-shadow: 0 0 12px rgba(255, 0, 122, 0.35);
}

.skill-toggle--off:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--color-on-surface-variant) 60%, white);
}

.skill-toggle--disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.skill-toggle__thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  border-radius: 9999px;
  background: #fff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  transition: transform 0.2s ease;
  pointer-events: none;
}

.skill-toggle--sm .skill-toggle__thumb {
  width: 18px;
  height: 18px;
}

.skill-toggle--md .skill-toggle__thumb {
  width: 22px;
  height: 22px;
}

.skill-toggle--sm.skill-toggle--on .skill-toggle__thumb {
  transform: translateX(20px);
}

.skill-toggle--md.skill-toggle--on .skill-toggle__thumb {
  transform: translateX(24px);
}

.skill-toggle:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px rgba(255, 0, 122, 0.45);
}

.skill-toggle--on:focus-visible {
  box-shadow:
    0 0 0 2px rgba(255, 0, 122, 0.45),
    0 0 12px rgba(255, 0, 122, 0.35);
}
</style>

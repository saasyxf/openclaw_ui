<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { resolveDefaultWsUrl } from '../lib/credentials'
import {
  buildAllowedOriginsCli,
  buildAllowedOriginsConfig,
  getBrowserOrigin,
  isCrossOriginGatewayUrl,
  isOriginNotAllowedError,
} from '../lib/origin'
import type { GatewayCredentials } from '../types/chat'

const props = defineProps<{
  open: boolean
  credentials: GatewayCredentials
  error: string | null
  isPairing: boolean
  isConnecting: boolean
}>()

const emit = defineEmits<{
  close: []
  connect: [credentials: GatewayCredentials]
}>()

const form = ref<GatewayCredentials>({ ...props.credentials })
const copied = ref<'config' | 'cli' | null>(null)

const browserOrigin = computed(() => getBrowserOrigin())
const crossOrigin = computed(() => isCrossOriginGatewayUrl(form.value.wsUrl))
const showOriginFix = computed(() => isOriginNotAllowedError(props.error))

const gatewayHttpOrigin = computed(() => {
  try {
    const parsed = new URL(form.value.wsUrl)
    const protocol = parsed.protocol === 'wss:' ? 'https:' : 'http:'
    return `${protocol}//${parsed.host}`
  } catch {
    return 'http://192.168.142.131:18789'
  }
})

const allowedOriginsConfig = computed(() =>
  buildAllowedOriginsConfig([gatewayHttpOrigin.value]),
)
const allowedOriginsCli = computed(() =>
  buildAllowedOriginsCli([gatewayHttpOrigin.value]),
)

watch(
  () => props.credentials,
  (value) => {
    form.value = { ...value }
  },
  { deep: true },
)

watch(
  () => props.open,
  (open) => {
    if (open) {
      copied.value = null
      form.value = {
        ...props.credentials,
        wsUrl: props.credentials.wsUrl || resolveDefaultWsUrl(),
      }
    }
  },
)

function submit() {
  if (props.isConnecting) return
  emit('connect', { ...form.value })
}

function useDevProxy() {
  form.value = {
    ...form.value,
    wsUrl: resolveDefaultWsUrl(),
  }
}

function useSameOriginGateway() {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  form.value = {
    ...form.value,
    wsUrl: `${proto}//${window.location.host}`,
  }
}

function useDirectGateway() {
  form.value = {
    ...form.value,
    wsUrl: 'ws://192.168.142.131:18789',
  }
}

async function copyText(text: string, kind: 'config' | 'cli') {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = kind
    setTimeout(() => {
      copied.value = null
    }, 2000)
  } catch {
    /* ignore */
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
      @click.self="emit('close')"
    >
      <div class="glass-panel rounded-2xl w-full max-w-lg p-8 space-y-6 shadow-2xl my-8">
        <div>
          <p class="text-[10px] font-code-label uppercase tracking-widest text-electric-pink mb-2">
            Gateway Connection
          </p>
          <h2 class="text-title-md font-bold text-on-surface">连接 硅基干警 Gateway</h2>
          <p class="text-sm text-on-surface-variant mt-2 leading-relaxed">
            当前页面来源：<code class="text-secondary-fixed">{{ browserOrigin }}</code>
          </p>
        </div>

        <div
          v-if="isConnecting"
          class="rounded-xl border border-electric-pink/30 bg-electric-pink/10 px-4 py-3 text-sm text-electric-pink flex items-center gap-2"
        >
          <span class="material-symbols-outlined text-base animate-spin">progress_activity</span>
          正在连接 Gateway，请稍候…
        </div>

        <div
          v-else-if="showOriginFix"
          class="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-4 text-sm space-y-3"
        >
          <p class="text-amber-100 font-medium">Origin 未授权</p>
          <p class="text-amber-100/80 leading-relaxed">
            你从 <code>{{ browserOrigin }}</code> 访问页面，但 Gateway 未允许该来源。
            需要在 Gateway 服务器上添加 <code>gateway.controlUi.allowedOrigins</code>。
          </p>
          <div class="rounded-lg bg-void-black/60 border border-glass-stroke p-3">
            <pre class="text-[11px] font-code-label text-on-surface/80 whitespace-pre-wrap break-all">{{ allowedOriginsConfig }}</pre>
          </div>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="text-xs px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15"
              @click="copyText(allowedOriginsConfig, 'config')"
            >
              {{ copied === 'config' ? '已复制 JSON' : '复制配置 JSON' }}
            </button>
            <button
              type="button"
              class="text-xs px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15"
              @click="copyText(allowedOriginsCli, 'cli')"
            >
              {{ copied === 'cli' ? '已复制命令' : '复制 CLI 命令' }}
            </button>
          </div>
          <p class="text-xs text-amber-100/70">
            写入配置后执行 <code>openclaw gateway restart</code>，然后重新点击连接。
          </p>
        </div>

        <div
          v-else-if="error || isPairing"
          class="rounded-xl border px-4 py-3 text-sm"
          :class="isPairing ? 'border-nebula-purple/40 bg-nebula-purple/10 text-secondary-fixed' : 'border-red-400/30 bg-red-500/10 text-red-200'"
        >
          {{ isPairing ? '设备等待配对：请在 Gateway 控制台批准此浏览器设备后自动重连。' : error }}
        </div>

        <div
          v-if="crossOrigin && !isConnecting"
          class="rounded-xl border border-nebula-purple/30 bg-nebula-purple/10 px-4 py-3 text-xs text-secondary-fixed leading-relaxed"
        >
          当前为跨域连接（页面 {{ browserOrigin }} → Gateway {{ gatewayHttpOrigin }}）。
          开发环境下即使用代理，也需要把 <code>{{ browserOrigin }}</code> 加入 Gateway 的 allowedOrigins。
        </div>

        <div class="space-y-4">
          <label class="block space-y-2">
            <span class="text-xs font-code-label uppercase text-on-surface-variant">WebSocket URL</span>
            <input
              v-model="form.wsUrl"
              type="text"
              class="w-full bg-surface-container-low border border-glass-stroke rounded-xl px-4 py-3 text-sm outline-none focus:border-electric-pink disabled:opacity-60"
              placeholder="ws://192.168.142.131:18789"
              :disabled="isConnecting"
            />
          </label>

          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="text-xs px-3 py-1.5 rounded-lg border border-glass-stroke hover:bg-white/5 disabled:opacity-40"
              :disabled="isConnecting"
              @click="useDevProxy"
            >
              开发代理（推荐）
            </button>
            <button
              type="button"
              class="text-xs px-3 py-1.5 rounded-lg border border-glass-stroke hover:bg-white/5 disabled:opacity-40"
              :disabled="isConnecting"
              @click="useSameOriginGateway"
            >
              同源 Gateway
            </button>
            <button
              type="button"
              class="text-xs px-3 py-1.5 rounded-lg border border-glass-stroke hover:bg-white/5 disabled:opacity-40"
              :disabled="isConnecting"
              @click="useDirectGateway"
            >
              直连 192.168.142.131
            </button>
          </div>

          <label class="block space-y-2">
            <span class="text-xs font-code-label uppercase text-on-surface-variant">认证方式</span>
            <select
              v-model="form.authMode"
              class="w-full bg-surface-container-low border border-glass-stroke rounded-xl px-4 py-3 text-sm outline-none focus:border-electric-pink disabled:opacity-60"
              :disabled="isConnecting"
            >
              <option value="token">Token (Bearer)</option>
              <option value="password">Password</option>
            </select>
          </label>

          <label class="block space-y-2">
            <span class="text-xs font-code-label uppercase text-on-surface-variant">
              {{ form.authMode === 'password' ? 'Gateway Password' : 'Gateway Token' }}
            </span>
            <input
              v-model="form.token"
              type="password"
              class="w-full bg-surface-container-low border border-glass-stroke rounded-xl px-4 py-3 text-sm outline-none focus:border-electric-pink disabled:opacity-60"
              placeholder="输入 Gateway Token 或 Password"
              :disabled="isConnecting"
            />
          </label>
        </div>

        <div class="flex gap-3 justify-end">
          <button
            type="button"
            class="px-4 py-2 rounded-xl border border-glass-stroke hover:bg-white/5 text-sm disabled:opacity-40"
            :disabled="isConnecting"
            @click="emit('close')"
          >
            关闭
          </button>
          <button
            type="button"
            class="px-5 py-2 rounded-xl bg-electric-pink text-white font-bold text-sm hover:bg-primary-container disabled:opacity-60 disabled:cursor-not-allowed min-w-[88px]"
            :disabled="isConnecting"
            @click="submit"
          >
            <span v-if="isConnecting" class="inline-flex items-center gap-1">
              <span class="material-symbols-outlined text-sm animate-spin">progress_activity</span>
              连接中
            </span>
            <span v-else>连接</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

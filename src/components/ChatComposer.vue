<script setup lang="ts">
import { nextTick, onUnmounted, ref, watch } from 'vue'
import ModelSelector from './ModelSelector.vue'
import { useSpeechRecognition } from '../composables/useSpeechRecognition'
import {
  fileToPendingAttachment,
  formatFileSize,
  isAllowedFile,
  revokePreviewUrl,
  type PendingAttachment,
} from '../lib/attachments'
import type { ContextUsage, ModelOption } from '../types/chat'

const props = defineProps<{
  isConnected: boolean
  isGenerating: boolean
  assistantName: string
  currentModel: string
  modelOptions: ModelOption[]
  selectedModelValue: string
  modelSelectorDisabled?: boolean
  isLoadingModels?: boolean
  contextUsage: ContextUsage | null
}>()

const emit = defineEmits<{
  send: [text: string, attachments: PendingAttachment[]]
  abort: []
  selectModel: [value: string]
}>()

const input = ref('')
const textareaRef = ref<HTMLTextAreaElement | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const attachments = ref<PendingAttachment[]>([])
const attachError = ref<string | null>(null)
const isDragging = ref(false)

const { isSupported: speechSupported, isListening, error: speechError, start: startRecognition, stop: stopRecognition } =
  useSpeechRecognition('zh-CN')
const speechPrefix = ref('')
const speechSessionText = ref('')
let speechUpdating = false

function resizeTextarea() {
  const el = textareaRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 160)}px`
}

watch(input, () => nextTick(resizeTextarea))

function clearAttachments() {
  for (const item of attachments.value) revokePreviewUrl(item.previewUrl)
  attachments.value = []
}

function removeAttachment(id: string) {
  const item = attachments.value.find((a) => a.id === id)
  if (item) revokePreviewUrl(item.previewUrl)
  attachments.value = attachments.value.filter((a) => a.id !== id)
}

async function addFiles(files: FileList | File[]) {
  attachError.value = null
  const list = Array.from(files)
  const valid = list.filter(isAllowedFile)
  const rejected = list.length - valid.length
  if (rejected > 0) {
    attachError.value =
      rejected === list.length
        ? '不支持视频文件，或文件超过 10MB'
        : `已跳过 ${rejected} 个不支持的文件（视频或超过 10MB）`
  }
  if (valid.length === 0) return
  try {
    const next = await Promise.all(valid.map(fileToPendingAttachment))
    attachments.value = [...attachments.value, ...next]
  } catch (err) {
    attachError.value = err instanceof Error ? err.message : '添加附件失败'
  }
}

function openFilePicker() {
  fileInputRef.value?.click()
}

function onFileChange(event: Event) {
  const inputEl = event.target as HTMLInputElement
  if (inputEl.files?.length) void addFiles(inputEl.files)
  inputEl.value = ''
}

function onDrop(event: DragEvent) {
  event.preventDefault()
  isDragging.value = false
  if (!props.isConnected || event.dataTransfer?.files?.length) {
    void addFiles(event.dataTransfer!.files)
  }
}

function onPaste(event: ClipboardEvent) {
  const items = event.clipboardData?.items
  if (!items) return
  const files: File[] = []
  for (const item of items) {
    if (item.kind === 'file') {
      const file = item.getAsFile()
      if (file) files.push(file)
    }
  }
  if (files.length > 0) {
    event.preventDefault()
    void addFiles(files)
  }
}

function applySpeechToInput(interim = '') {
  const prefix = speechPrefix.value
  const session = speechSessionText.value + interim
  const spacer = prefix && session && !prefix.endsWith(' ') ? ' ' : ''
  speechUpdating = true
  input.value = `${prefix}${spacer}${session}`.trimStart()
  void nextTick(() => {
    speechUpdating = false
  })
}

function startSpeech() {
  if (!speechSupported.value) {
    attachError.value = '当前浏览器不支持语音输入，请使用 Chrome 或 Edge'
    return
  }
  speechPrefix.value = input.value
  speechSessionText.value = ''
  startRecognition((text, isFinal) => {
    if (isFinal) speechSessionText.value += text
    applySpeechToInput(isFinal ? '' : text)
    nextTick(resizeTextarea)
  })
}

function stopSpeech() {
  stopRecognition()
  speechSessionText.value = ''
}

function toggleSpeech() {
  if (isListening.value) stopSpeech()
  else startSpeech()
}

function onTextareaInput() {
  if (isListening.value && !speechUpdating) {
    speechPrefix.value = input.value
    speechSessionText.value = ''
  }
  resizeTextarea()
}

function submit() {
  const text = input.value.trim()
  const pending = [...attachments.value]
  if ((!text && pending.length === 0) || props.isGenerating || !props.isConnected) return
  emit('send', text, pending)
  input.value = ''
  clearAttachments()
  stopSpeech()
  speechPrefix.value = ''
  nextTick(resizeTextarea)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    submit()
  }
}

const canSend = () =>
  props.isConnected &&
  !props.isGenerating &&
  (input.value.trim().length > 0 || attachments.value.length > 0)

onUnmounted(() => {
  clearAttachments()
  stopSpeech()
})
</script>

<template>
  <div class="shrink-0 border-t border-glass-stroke bg-background/80 backdrop-blur-md px-6 py-4">
    <div
      v-if="contextUsage"
      class="mb-3 flex items-center gap-3 text-[11px] text-on-surface-variant font-code-label"
    >
      <div class="flex-1 h-1 rounded-full bg-surface-container-highest overflow-hidden">
        <div
          class="h-full bg-electric-pink transition-all duration-300"
          :style="{ width: `${contextUsage.pct}%` }"
        />
      </div>
      <span>{{ contextUsage.pct }}% context used</span>
      <span class="opacity-70">{{ contextUsage.detail }}</span>
    </div>

    <div
      class="rounded-2xl border transition-colors overflow-hidden"
      :class="
        isDragging
          ? 'border-electric-pink bg-electric-pink/5'
          : 'border-glass-stroke bg-surface-container-low focus-within:border-electric-pink/50'
      "
      @dragover.prevent="isDragging = true"
      @dragleave.prevent="isDragging = false"
      @drop="onDrop"
    >
      <input
        ref="fileInputRef"
        type="file"
        class="hidden"
        multiple
        :disabled="!isConnected"
        @change="onFileChange"
      />

      <div
        v-if="attachments.length > 0"
        class="flex flex-wrap gap-2 px-4 pt-3"
      >
        <div
          v-for="item in attachments"
          :key="item.id"
          class="relative group flex items-center gap-2 rounded-xl border border-glass-stroke bg-void-black/40 px-2 py-1.5 text-xs"
        >
          <img
            v-if="item.kind === 'image' && item.previewUrl"
            :src="item.previewUrl"
            :alt="item.fileName"
            class="w-10 h-10 rounded-lg object-cover"
          />
          <span v-else class="material-symbols-outlined text-base text-on-surface-variant">
            description
          </span>
          <div class="min-w-0 max-w-[140px]">
            <div class="truncate text-on-surface">{{ item.fileName }}</div>
            <div class="text-on-surface-variant">{{ formatFileSize(item.sizeBytes) }}</div>
          </div>
          <button
            type="button"
            class="p-1 rounded-lg hover:bg-white/10 text-on-surface-variant"
            title="移除"
            @click="removeAttachment(item.id)"
          >
            <span class="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      </div>

      <p
        v-if="attachError || speechError"
        class="px-4 pt-2 text-xs text-red-400"
      >
        {{ attachError || speechError }}
      </p>

      <textarea
        ref="textareaRef"
        v-model="input"
        rows="1"
        class="w-full bg-transparent px-4 pt-4 pb-2 text-sm outline-none resize-none min-h-[52px] max-h-40 custom-scrollbar"
        :placeholder="
          isConnected
            ? attachments.length
              ? '可添加说明文字，Enter 发送'
              : `给 ${assistantName} 发消息（Enter 发送，Shift+Enter 换行）`
            : '请先连接 Gateway…'
        "
        :disabled="!isConnected"
        @keydown="onKeydown"
        @input="onTextareaInput"
        @paste="onPaste"
      />

      <div class="flex items-center justify-between px-3 pb-3">
        <div class="flex items-center gap-1 text-on-surface-variant">
          <button
            type="button"
            class="p-2 rounded-lg hover:bg-white/5 disabled:opacity-40"
            :disabled="!isConnected"
            title="上传文件"
            @click="openFilePicker"
          >
            <span class="material-symbols-outlined text-lg">attach_file</span>
          </button>
          <button
            type="button"
            class="p-2 rounded-lg hover:bg-white/5 disabled:opacity-40"
            :class="isListening ? 'text-electric-pink bg-electric-pink/10' : ''"
            :disabled="!isConnected"
            :title="isListening ? '关闭语音输入' : '开启语音输入'"
            :aria-pressed="isListening"
            @click="toggleSpeech"
          >
            <span class="material-symbols-outlined text-lg">
              {{ isListening ? 'mic' : 'mic_none' }}
            </span>
          </button>
          <span
            v-if="isListening"
            class="text-[11px] text-electric-pink animate-pulse"
          >
            听写中
          </span>
        </div>

        <div class="flex items-center gap-3">
          <ModelSelector
            v-if="currentModel || modelOptions.length > 1 || isLoadingModels"
            :options="modelOptions"
            :selected-value="selectedModelValue"
            :selected-label="currentModel || '默认模型'"
            :disabled="modelSelectorDisabled"
            :loading="isLoadingModels"
            @select="(value) => emit('selectModel', value)"
          />
          <button
            v-if="isGenerating"
            type="button"
            class="px-4 py-2 rounded-xl border border-glass-stroke hover:bg-white/5 text-sm font-medium"
            @click="emit('abort')"
          >
            停止
          </button>
          <button
            v-else
            type="button"
            class="px-4 py-2 rounded-xl bg-electric-pink hover:bg-primary-container text-white text-sm font-bold disabled:opacity-40"
            :disabled="!canSend()"
            @click="submit"
          >
            发送
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

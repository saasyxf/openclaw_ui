import { onUnmounted, ref } from 'vue'

type SpeechRecognitionCtor = new () => SpeechRecognition

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function useSpeechRecognition(lang = 'zh-CN') {
  const Ctor = getSpeechRecognitionCtor()
  const isSupported = ref(!!Ctor)
  const isListening = ref(false)
  const error = ref<string | null>(null)

  let recognition: SpeechRecognition | null = null
  let onResult: ((text: string, isFinal: boolean) => void) | null = null
  let manualStop = false

  function teardown() {
    if (!recognition) return
    recognition.onresult = null
    recognition.onerror = null
    recognition.onend = null
    try {
      recognition.abort()
    } catch {
      /* ignore */
    }
    recognition = null
  }

  function bindHandlers(instance: SpeechRecognition) {
    instance.onresult = (event: SpeechRecognitionEvent) => {
      let interim = ''
      let finalText = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const text = result[0]?.transcript ?? ''
        if (result.isFinal) finalText += text
        else interim += text
      }
      if (finalText) onResult?.(finalText, true)
      else if (interim) onResult?.(interim, false)
    }

    instance.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === 'aborted') return
      error.value =
        event.error === 'not-allowed'
          ? '请允许麦克风权限'
          : `语音识别失败：${event.error}`
      manualStop = true
      isListening.value = false
      onResult = null
      teardown()
    }

    instance.onend = () => {
      if (manualStop) {
        isListening.value = false
        onResult = null
        recognition = null
        return
      }
      if (!onResult || !recognition) return
      try {
        recognition.start()
      } catch {
        window.setTimeout(() => {
          if (manualStop || !onResult || !recognition) return
          try {
            recognition.start()
          } catch {
            manualStop = true
            isListening.value = false
            onResult = null
            teardown()
          }
        }, 200)
      }
    }
  }

  function createRecognition() {
    if (!Ctor) return null
    teardown()

    const instance = new Ctor()
    instance.continuous = true
    instance.interimResults = true
    instance.lang = lang
    bindHandlers(instance)
    recognition = instance
    return instance
  }

  function start(callback: (text: string, isFinal: boolean) => void) {
    if (isListening.value) return
    const instance = createRecognition()
    if (!instance) {
      error.value = '当前浏览器不支持语音输入'
      return
    }
    manualStop = false
    onResult = callback
    error.value = null
    try {
      instance.start()
      isListening.value = true
    } catch (err) {
      error.value = err instanceof Error ? err.message : '无法启动语音识别'
      manualStop = true
      isListening.value = false
      onResult = null
      teardown()
    }
  }

  function stop() {
    manualStop = true
    if (recognition) {
      try {
        recognition.stop()
      } catch {
        teardown()
      }
    } else {
      isListening.value = false
      onResult = null
    }
  }

  onUnmounted(() => {
    stop()
    teardown()
  })

  return { isSupported, isListening, error, start, stop }
}

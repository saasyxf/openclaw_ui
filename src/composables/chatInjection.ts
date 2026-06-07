import { inject, type InjectionKey } from 'vue'
import type { useGateway } from './useGateway'

export type ChatState = ReturnType<typeof useGateway>

export const chatKey: InjectionKey<ChatState> = Symbol('chat')

export function useChatInject(): ChatState {
  const chat = inject(chatKey)
  if (!chat) {
    throw new Error('Chat state not provided')
  }
  return chat
}

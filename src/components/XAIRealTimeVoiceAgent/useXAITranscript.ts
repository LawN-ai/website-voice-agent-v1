import { useState, useCallback } from 'react'
import type { TranscriptMessage } from './types'

interface UseXAITranscriptReturn {
  messages: TranscriptMessage[]
  addUserMessage: (id: string, text: string) => void
  appendAssistantDelta: (id: string, delta: string) => void
  finaliseAssistantMessage: (id: string) => void
  clear: () => void
}

export function useXAITranscript(): UseXAITranscriptReturn {
  const [messages, setMessages] = useState<TranscriptMessage[]>([])

  const addUserMessage = useCallback((id: string, text: string) => {
    setMessages(prev => {
      const exists = prev.some(m => m.id === id)
      if (exists) {
        return prev.map(m => m.id === id ? { ...m, text, pending: false } : m)
      }
      return [...prev, { id, role: 'user', text }]
    })
  }, [])

  const appendAssistantDelta = useCallback((id: string, delta: string) => {
    setMessages(prev => {
      const existing = prev.find(m => m.id === id)
      if (existing) {
        return prev.map(m => m.id === id ? { ...m, text: m.text + delta } : m)
      }
      return [...prev, { id, role: 'assistant', text: delta }]
    })
  }, [])

  const finaliseAssistantMessage = useCallback((_id: string) => {}, [])

  const clear = useCallback(() => { setMessages([]) }, [])

  return { messages, addUserMessage, appendAssistantDelta, finaliseAssistantMessage, clear }
}

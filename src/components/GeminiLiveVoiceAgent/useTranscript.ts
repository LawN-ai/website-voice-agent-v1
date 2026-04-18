import { useState, useCallback } from 'react'
import type { TranscriptMessage } from './types'

interface UseTranscriptReturn {
  messages: TranscriptMessage[]
  addUserPlaceholder: (id: string) => void
  addUserMessage: (id: string, text: string) => void
  appendAssistantDelta: (id: string, delta: string) => void
  finaliseAssistantMessage: (id: string) => void
  clear: () => void
}

export function useTranscript(): UseTranscriptReturn {
  const [messages, setMessages] = useState<TranscriptMessage[]>([])

  const addUserPlaceholder = useCallback((id: string) => {
    setMessages(prev => [...prev, { id, role: 'user', text: '', pending: true }])
  }, [])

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

  return { messages, addUserPlaceholder, addUserMessage, appendAssistantDelta, finaliseAssistantMessage, clear }
}

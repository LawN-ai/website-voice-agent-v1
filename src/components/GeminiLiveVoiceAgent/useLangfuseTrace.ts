'use client'

import { useRef, useCallback } from 'react'

interface UseLangfuseTraceReturn {
  initSession: () => void
  logUserInput: (text: string) => void
  logAssistantOutput: (text: string) => void
  logToolCall: (toolName: string, args: Record<string, unknown>, result: string) => void
}

export function useLangfuseTrace(): UseLangfuseTraceReturn {
  const sessionIdRef = useRef<string | null>(null)

  const fireAndForget = useCallback((body: object) => {
    void fetch('/api/langfuse/trace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, sessionId: sessionIdRef.current }),
    }).catch(() => { /* observability failure must not affect the voice session */ })
  }, [])

  const initSession = useCallback(() => {
    sessionIdRef.current = crypto.randomUUID()
  }, [])

  const logUserInput = useCallback((text: string) => {
    if (!sessionIdRef.current) return
    fireAndForget({ type: 'user_input', text })
  }, [fireAndForget])

  const logAssistantOutput = useCallback((text: string) => {
    if (!sessionIdRef.current) return
    fireAndForget({ type: 'assistant_output', text })
  }, [fireAndForget])

  const logToolCall = useCallback((
    toolName: string,
    args: Record<string, unknown>,
    result: string
  ) => {
    if (!sessionIdRef.current) return
    fireAndForget({ type: 'tool_call', toolName, args, result })
  }, [fireAndForget])

  return { initSession, logUserInput, logAssistantOutput, logToolCall }
}

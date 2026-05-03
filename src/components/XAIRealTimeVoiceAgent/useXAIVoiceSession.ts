'use client'

import { useState, useRef, useCallback } from 'react'
import type { AgentStatus } from './types'
import { getXAISystemPrompt } from './getXAISystemPrompt'
import { toolDefinitions, executeToolCall } from './useXAIToolCalling'
import { useXAIAudioQueue } from './useXAIAudioQueue'
import { useLangfuseTrace } from '@/lib/useLangfuseTrace'

interface UseXAIVoiceSessionProps {
  onAddUserMessage: (id: string, text: string) => void
  onAppendAssistantDelta: (id: string, delta: string) => void
  onFinaliseAssistantMessage: (id: string) => void
  onClearTranscript: () => void
}

interface UseXAIVoiceSessionReturn {
  isConnected: boolean
  status: AgentStatus
  error: string | null
  startSession: () => Promise<void>
  endSession: () => void
  sendTextMessage: (text: string) => void
}

interface ConversationItem {
  id?: string
  type?: string
  role?: string
  content?: Array<{ type?: string; transcript?: string }>
}

function encodePcmToBase64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length)
  for (let i = 0; i < float32.length; i++) {
    int16[i] = Math.max(-32768, Math.min(32767, Math.round(float32[i] * 32767)))
  }
  const uint8 = new Uint8Array(int16.buffer)
  let binary = ''
  for (let j = 0; j < uint8.length; j++) {
    binary += String.fromCharCode(uint8[j])
  }
  return btoa(binary)
}

export function useXAIVoiceSession({
  onAddUserMessage,
  onAppendAssistantDelta,
  onFinaliseAssistantMessage,
  onClearTranscript,
}: UseXAIVoiceSessionProps): UseXAIVoiceSessionReturn {
  const [isConnected, setIsConnected] = useState(false)
  const [status, setStatus] = useState<AgentStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  const wsRef = useRef<WebSocket | null>(null)
  const micStreamRef = useRef<MediaStream | null>(null)
  const micContextRef = useRef<AudioContext | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const assistantIdRef = useRef<string | null>(null)
  const assistantTextRef = useRef<string>('')
  const pendingToolCallRef = useRef<boolean>(false)

  const { enqueue: enqueueAudio, interrupt: interruptAudio } = useXAIAudioQueue()
  const { initSession, logUserInput, logAssistantOutput, logToolCall } = useLangfuseTrace()

  const handleFunctionCall = useCallback(
    async (call: { name: string; arguments: string; call_id: string }) => {
      setStatus('thinking')
      const ws = wsRef.current
      if (!ws || ws.readyState !== WebSocket.OPEN) return
      try {
        const args = JSON.parse(call.arguments ?? '{}') as Record<string, unknown>
        const result = await executeToolCall(call.name, args)
        logToolCall(call.name, args, result)
        ws.send(JSON.stringify({
          type: 'conversation.item.create',
          item: { type: 'function_call_output', call_id: call.call_id, output: result },
        }))
        ws.send(JSON.stringify({ type: 'response.create' }))
        pendingToolCallRef.current = false
      } catch {
        const currentWs = wsRef.current
        if (currentWs && currentWs.readyState === WebSocket.OPEN) {
          currentWs.send(JSON.stringify({
            type: 'conversation.item.create',
            item: {
              type: 'function_call_output',
              call_id: call.call_id,
              output: JSON.stringify({ status: 'error', message: 'Invalid tool arguments.' }),
            },
          }))
          currentWs.send(JSON.stringify({ type: 'response.create' }))
        }
        pendingToolCallRef.current = false
      }
    },
    [logToolCall]
  )

  const handleMessage = useCallback(
    (event: MessageEvent) => {
      try {
        const msg = JSON.parse(event.data as string) as Record<string, unknown>
        switch (msg.type) {
          case 'session.created':
            setIsConnected(true)
            setStatus('idle')
            break
          case 'input_audio_buffer.speech_started':
            setStatus('listening')
            interruptAudio()
            break
          case 'response.created':
            setStatus('thinking')
            break
          case 'response.output_audio.delta':
            enqueueAudio(msg.delta as string)
            setStatus('speaking')
            break
          case 'response.output_audio_transcript.delta': {
            const itemId = (msg.item_id as string) ?? `xai-${Date.now()}`
            if (!assistantIdRef.current) assistantIdRef.current = itemId
            assistantTextRef.current += msg.delta as string
            onAppendAssistantDelta(assistantIdRef.current, msg.delta as string)
            break
          }
          case 'response.output_audio_transcript.done':
            if (assistantIdRef.current) {
              onFinaliseAssistantMessage(assistantIdRef.current)
              logAssistantOutput(assistantTextRef.current)
              assistantIdRef.current = null
              assistantTextRef.current = ''
            }
            break
          case 'conversation.item.added': {
            const item = msg.item as ConversationItem | undefined
            if (item?.type === 'message' && item.role === 'user') {
              const audioContent = item.content?.find(c => c.type === 'input_audio')
              const transcript = audioContent?.transcript ?? ''
              if (transcript) {
                onAddUserMessage(item.id ?? `user-${Date.now()}`, transcript)
                logUserInput(transcript)
              }
            }
            break
          }
          case 'response.function_call_arguments.done':
            pendingToolCallRef.current = true
            handleFunctionCall({
              name: msg.name as string,
              arguments: msg.arguments as string,
              call_id: msg.call_id as string,
            }).catch(() => {
              pendingToolCallRef.current = false
              setStatus('idle')
            })
            break
          case 'response.done':
            if (!pendingToolCallRef.current) setStatus('idle')
            break
        }
      } catch {
        // Ignore malformed events
      }
    },
    [enqueueAudio, interruptAudio, onAddUserMessage, onAppendAssistantDelta, onFinaliseAssistantMessage, handleFunctionCall, logUserInput, logAssistantOutput]
  )

  const startSession = useCallback(async () => {
    setError(null)
    try {
      const tokenRes = await fetch('/api/xai-ephemeral-token', { method: 'POST' })
      if (!tokenRes.ok) throw new Error('Failed to get ephemeral token')
      const tokenData = await tokenRes.json() as { client_secret: string; model: string }

      initSession()

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      micStreamRef.current = stream

      const ws = new WebSocket(
        `wss://api.x.ai/v1/realtime?model=${encodeURIComponent(tokenData.model)}`,
        [`xai-client-secret.${tokenData.client_secret}`]
      )
      wsRef.current = ws

      ws.onmessage = handleMessage
      ws.onerror = () => {
        setError('WebSocket connection error')
        setIsConnected(false)
        setStatus('idle')
      }
      ws.onclose = () => {
        setIsConnected(false)
        setStatus('idle')
      }

      ws.onopen = () => {
        ws.send(JSON.stringify({
          type: 'session.update',
          session: {
            voice: 'eve',
            instructions: getXAISystemPrompt(),
            turn_detection: { type: 'server_vad' },
            tools: toolDefinitions,
          },
        }))

        const micContext = new AudioContext({ sampleRate: 24000 })
        micContextRef.current = micContext
        const source = micContext.createMediaStreamSource(stream)
        const processor = micContext.createScriptProcessor(4096, 1, 1)
        processorRef.current = processor
        source.connect(processor)
        processor.connect(micContext.destination)

        processor.onaudioprocess = (e: AudioProcessingEvent) => {
          if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return
          const audio = encodePcmToBase64(e.inputBuffer.getChannelData(0))
          wsRef.current.send(JSON.stringify({ type: 'input_audio_buffer.append', audio }))
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start session')
      setIsConnected(false)
      setStatus('idle')
    }
  }, [handleMessage, initSession])

  const endSession = useCallback(() => {
    processorRef.current?.disconnect()
    processorRef.current = null
    micContextRef.current?.close()
    micContextRef.current = null
    micStreamRef.current?.getTracks().forEach(track => track.stop())
    micStreamRef.current = null
    wsRef.current?.close()
    wsRef.current = null
    interruptAudio()
    assistantIdRef.current = null
    assistantTextRef.current = ''
    setIsConnected(false)
    setStatus('idle')
    setError(null)
    onClearTranscript()
  }, [interruptAudio, onClearTranscript])

  const sendTextMessage = useCallback((text: string) => {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    onAddUserMessage(`text-${Date.now()}`, text)
    logUserInput(text)
    ws.send(JSON.stringify({
      type: 'conversation.item.create',
      item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] },
    }))
    ws.send(JSON.stringify({ type: 'response.create' }))
  }, [onAddUserMessage, logUserInput])

  return { isConnected, status, error, startSession, endSession, sendTextMessage }
}

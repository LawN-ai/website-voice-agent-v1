'use client'

import { useState, useRef, useCallback } from 'react'
import { GoogleGenAI } from '@google/genai'
import type { Modality, LiveServerMessage } from '@google/genai'
import type { AgentStatus } from './types'
import { getSystemPrompt } from './getGeminiSystemPrompt'
import { toolDefinitions, executeToolCall } from './useGeminiToolCalling'
import { useAudioQueue } from './useAudioQueue'
import { useLangfuseTrace } from '@/lib/useLangfuseTrace'

interface UseGeminiLiveSessionProps {
  onAddUserMessage: (id: string, text: string) => void
  onAppendAssistantDelta: (id: string, delta: string) => void
  onFinaliseAssistantMessage: (id: string) => void
  onClearTranscript: () => void
}

interface UseGeminiLiveSessionReturn {
  isConnected: boolean
  status: AgentStatus
  error: string | null
  startSession: () => Promise<void>
  endSession: () => void
  sendTextMessage: (text: string) => void
}

interface LiveSession {
  sendRealtimeInput: (input: { text?: string; audio?: { data: string; mimeType: string } }) => void
  sendToolResponse: (response: { functionResponses: Array<{ id: string; name: string; response: Record<string, unknown> }> }) => void
  close: () => void
}

interface FunctionCall {
  id: string
  name: string
  args?: Record<string, unknown>
}

export function useGeminiLiveSession({
  onAddUserMessage,
  onAppendAssistantDelta,
  onFinaliseAssistantMessage,
  onClearTranscript,
}: UseGeminiLiveSessionProps): UseGeminiLiveSessionReturn {
  const [isConnected, setIsConnected] = useState(false)
  const [status, setStatus] = useState<AgentStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  const sessionRef = useRef<LiveSession | null>(null)
  const micStreamRef = useRef<MediaStream | null>(null)
  const micContextRef = useRef<AudioContext | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const assistantIdRef = useRef<string | null>(null)
  const assistantTextRef = useRef<string>('')

  const audioQueue = useAudioQueue()
  const { initSession, logUserInput, logAssistantOutput, logToolCall } = useLangfuseTrace()

  const handleMessage = useCallback((response: LiveServerMessage) => {
    const content = (response as any).serverContent as Record<string, unknown> | undefined
    if (content) {
      const modelTurn = content.modelTurn as { parts?: Array<{ inlineData?: { data: string } }> } | undefined
      if (modelTurn?.parts) {
        for (const part of modelTurn.parts) {
          if (part.inlineData?.data) {
            if (!assistantIdRef.current) {
              assistantIdRef.current = `gemini-${Date.now()}`
              setStatus('speaking')
            }
            audioQueue.enqueue(part.inlineData.data)
          }
        }
      }

      const outputTranscription = content.outputTranscription as { text?: string } | undefined
      if (outputTranscription?.text) {
        const id = assistantIdRef.current ?? `gemini-${Date.now()}`
        assistantIdRef.current = id
        assistantTextRef.current += outputTranscription.text
        onAppendAssistantDelta(id, outputTranscription.text)
      }

      const inputTranscription = content.inputTranscription as { text?: string } | undefined
      if (inputTranscription?.text) {
        onAddUserMessage(`user-${Date.now()}`, inputTranscription.text)
        logUserInput(inputTranscription.text)
      }

      if (content.interrupted) {
        audioQueue.interrupt()
        assistantIdRef.current = null
        assistantTextRef.current = ''
        setStatus('listening')
      }

      if (content.turnComplete) {
        if (assistantIdRef.current) {
          onFinaliseAssistantMessage(assistantIdRef.current)
          assistantIdRef.current = null
        }
        if (assistantTextRef.current) {
          logAssistantOutput(assistantTextRef.current)
          assistantTextRef.current = ''
        }
        setStatus('listening')
      }
    }

    const toolCall = (response as any).toolCall as { functionCalls?: FunctionCall[] } | undefined
    if (toolCall?.functionCalls?.length) {
      setStatus('thinking')
      Promise.all(
        toolCall.functionCalls.map(async (call) => {
          const args = (call.args ?? {}) as Record<string, unknown>
          const result = await executeToolCall(call.name, args)
          logToolCall(call.name, args, result)
          return { id: call.id, name: call.name, result }
        })
      ).then((responses) => {
        sessionRef.current?.sendToolResponse({
          functionResponses: responses.map(r => ({
            id: r.id,
            name: r.name,
            response: { output: r.result },
          })),
        })
        setStatus('listening')
      }).catch(() => {
        setStatus('listening')
      })
    }
  }, [audioQueue, onAddUserMessage, onAppendAssistantDelta, onFinaliseAssistantMessage, logUserInput, logAssistantOutput, logToolCall])

  const startSession = useCallback(async () => {
    setError(null)
    try {
      const tokenRes = await fetch('/api/gemini-ephemeral-token', { method: 'POST' })
      if (!tokenRes.ok) throw new Error('Failed to get ephemeral token')
      const tokenData = await tokenRes.json() as { name: string; model: string }

      initSession()

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      micStreamRef.current = stream

      const ai = new GoogleGenAI({ apiKey: tokenData.name, httpOptions: { apiVersion: 'v1alpha' } })
      const session = await ai.live.connect({
        model: tokenData.model,
        config: {
          responseModalities: ['AUDIO' as Modality],
          systemInstruction: { parts: [{ text: getSystemPrompt() }] },
          tools: [{ functionDeclarations: toolDefinitions as any }],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            setIsConnected(true)
            setStatus('listening')
          },
          onmessage: (response: LiveServerMessage) => handleMessage(response),
          onerror: (e: ErrorEvent) => {
            setError(e?.message ?? 'Connection error')
            setIsConnected(false)
            setStatus('idle')
          },
          onclose: () => {
            setIsConnected(false)
            setStatus('idle')
          },
        },
      }) as LiveSession
      sessionRef.current = session

      const micContext = new AudioContext({ sampleRate: 16000 })
      micContextRef.current = micContext
      const source = micContext.createMediaStreamSource(stream)
      const processor = micContext.createScriptProcessor(4096, 1, 1)
      processorRef.current = processor
      source.connect(processor)
      processor.connect(micContext.destination)

      processor.onaudioprocess = (e: AudioProcessingEvent) => {
        if (!sessionRef.current) return
        const float32 = e.inputBuffer.getChannelData(0)
        const int16 = new Int16Array(float32.length)
        for (let i = 0; i < float32.length; i++) {
          int16[i] = Math.max(-32768, Math.min(32767, Math.round(float32[i] * 32767)))
        }
        const uint8 = new Uint8Array(int16.buffer)
        let binary = ''
        for (let j = 0; j < uint8.length; j++) {
          binary += String.fromCharCode(uint8[j])
        }
        sessionRef.current.sendRealtimeInput({
          audio: { data: btoa(binary), mimeType: 'audio/pcm;rate=16000' },
        })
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
    micStreamRef.current?.getTracks().forEach(t => t.stop())
    micStreamRef.current = null
    sessionRef.current?.close()
    sessionRef.current = null
    audioQueue.interrupt()
    assistantIdRef.current = null
    assistantTextRef.current = ''
    setIsConnected(false)
    setStatus('idle')
    setError(null)
    onClearTranscript()
  }, [audioQueue, onClearTranscript])

  const sendTextMessage = useCallback((text: string) => {
    if (!sessionRef.current) return
    onAddUserMessage(`text-${Date.now()}`, text)
    sessionRef.current.sendRealtimeInput({ text })
  }, [onAddUserMessage])

  return { isConnected, status, error, startSession, endSession, sendTextMessage }
}

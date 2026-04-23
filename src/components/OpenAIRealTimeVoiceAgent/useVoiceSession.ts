'use client'

import { useState, useRef, useCallback } from 'react'
import type { AgentStatus } from './types'
import { getSystemPrompt } from './getSystemPrompt'
import { toolDefinitions, executeToolCall } from './useToolCalling'
import { useLangfuseTrace } from '@/lib/useLangfuseTrace'

interface OutputItem { type: string }
interface FunctionCallItem { type: 'function_call'; name: string; arguments: string; call_id: string }

interface UseVoiceSessionProps {
  onAddUserPlaceholder: (id: string) => void
  onAddUserMessage: (id: string, text: string) => void
  onAppendAssistantDelta: (id: string, delta: string) => void
  onFinaliseAssistantMessage: (id: string) => void
  onClearTranscript: () => void
}

interface UseVoiceSessionReturn {
  isConnected: boolean
  status: AgentStatus
  error: string | null
  startSession: () => Promise<void>
  endSession: () => void
  sendTextMessage: (text: string) => void
}

export function useVoiceSession({
  onAddUserPlaceholder,
  onAddUserMessage,
  onAppendAssistantDelta,
  onFinaliseAssistantMessage,
  onClearTranscript,
}: UseVoiceSessionProps): UseVoiceSessionReturn {
  const [isConnected, setIsConnected] = useState(false)
  const [status, setStatus] = useState<AgentStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  const peerConnectionRef = useRef<RTCPeerConnection | null>(null)
  const dataChannelRef = useRef<RTCDataChannel | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const assistantTextRef = useRef<string>('')
  const { initSession, logUserInput, logAssistantOutput, logToolCall } = useLangfuseTrace()

  const handleFunctionCall = useCallback(
    async (call: { name: string; arguments: string; call_id: string }) => {
      const dc = dataChannelRef.current
      if (!dc || dc.readyState !== 'open') {
        setStatus('idle')
        return
      }
      try {
        const args = JSON.parse(call.arguments ?? '{}') as Record<string, unknown>
        const result = await executeToolCall(call.name, args)
        logToolCall(call.name, args, result)
        dc.send(JSON.stringify({
          type: 'conversation.item.create',
          item: {
            type: 'function_call_output',
            call_id: call.call_id,
            output: result,
          },
        }))
        dc.send(JSON.stringify({ type: 'response.create' }))
      } catch {
        const dc = dataChannelRef.current
        if (dc && dc.readyState === 'open') {
          dc.send(JSON.stringify({
            type: 'conversation.item.create',
            item: {
              type: 'function_call_output',
              call_id: call.call_id,
              output: JSON.stringify({ status: 'error', message: 'Invalid tool arguments.' }),
            },
          }))
          dc.send(JSON.stringify({ type: 'response.create' }))
        }
        setStatus('idle')
      }
    },
    // deps: logToolCall only; dataChannelRef read via .current at call time; executeToolCall is module-stable
    [logToolCall]
  )

  const handleDataChannelMessage = useCallback(
    (event: MessageEvent) => {
      try {
        const msg = JSON.parse(event.data as string)
        switch (msg.type) {
          case 'input_audio_buffer.committed':
            onAddUserPlaceholder(msg.item_id as string)
            break
          case 'input_audio_buffer.speech_started':
            setStatus('listening')
            break
          case 'response.created':
            setStatus('thinking')
            break
          case 'output_audio_buffer.started':
            setStatus('speaking')
            break
          case 'output_audio_buffer.stopped':
            setStatus('idle')
            break
          case 'response.done': {
            const output = (msg.response?.output ?? []) as OutputItem[]
            const functionCall = output.find(o => o.type === 'function_call') as FunctionCallItem | undefined
            if (functionCall) {
              // Fire-and-forget: MessageEvent handlers cannot be async; status is managed inside handleFunctionCall
              handleFunctionCall(functionCall)
            } else {
              setStatus('idle')
            }
            break
          }
          case 'response.output_audio_transcript.delta':
            onAppendAssistantDelta(msg.item_id as string, msg.delta as string)
            assistantTextRef.current += msg.delta as string
            break
          case 'response.output_audio_transcript.done':
            onFinaliseAssistantMessage(msg.item_id as string)
            logAssistantOutput(assistantTextRef.current)
            assistantTextRef.current = ''
            break
          case 'conversation.item.input_audio_transcription.completed':
            onAddUserMessage(msg.item_id as string, msg.transcript as string)
            logUserInput(msg.transcript as string)
            break
        }
      } catch {
        // Ignore malformed events
      }
    },
    [onAddUserPlaceholder, onAddUserMessage, onAppendAssistantDelta, onFinaliseAssistantMessage, handleFunctionCall, logUserInput, logAssistantOutput]
  )

  const startSession = useCallback(async () => {
    setError(null)
    try {
      const tokenRes = await fetch('/api/openai-ephemeral-token', { method: 'POST' })
      if (!tokenRes.ok) throw new Error('Failed to get ephemeral token')
      const sessionData = await tokenRes.json() as { value: string }
      const ephemeralKey = sessionData.value
      initSession()

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })

      const pc = new RTCPeerConnection()
      peerConnectionRef.current = pc

      const audio = new Audio()
      audio.autoplay = true
      audioRef.current = audio
      pc.ontrack = (e) => {
        audio.srcObject = e.streams[0]
      }

      stream.getTracks().forEach(track => pc.addTrack(track, stream))

      const dc = pc.createDataChannel('oai-events')
      dataChannelRef.current = dc
      dc.onmessage = handleDataChannelMessage
      dc.onopen = () => {
        dc.send(JSON.stringify({
          type: 'session.update',
          session: {
            type: 'realtime',
            instructions: getSystemPrompt(),
            tools: toolDefinitions,
            audio: {
              input: {
                turn_detection: { type: 'semantic_vad', eagerness: 'low' },
                transcription: { model: 'gpt-4o-transcribe' },
              },
            },
          },
        }))
        setIsConnected(true)
        setStatus('idle')
      }

      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)

      const sdpRes = await fetch(
        'https://api.openai.com/v1/realtime/calls',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${ephemeralKey}`,
            'Content-Type': 'application/sdp',
          },
          body: offer.sdp,
        }
      )
      if (!sdpRes.ok) throw new Error('WebRTC SDP negotiation failed')
      const answerSdp = await sdpRes.text()
      await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start session')
      setIsConnected(false)
      setStatus('idle')
    }
  }, [handleDataChannelMessage])

  const endSession = useCallback(() => {
    peerConnectionRef.current?.getSenders().forEach(s => s.track?.stop())
    dataChannelRef.current?.close()
    peerConnectionRef.current?.close()
    peerConnectionRef.current = null
    dataChannelRef.current = null
    audioRef.current = null
    setIsConnected(false)
    setStatus('idle')
    setError(null)
    assistantTextRef.current = ''
    onClearTranscript()
  }, [onClearTranscript])

  const sendTextMessage = useCallback(
    (text: string) => {
      const dc = dataChannelRef.current
      if (!dc || dc.readyState !== 'open') return
      const id = `text-${Date.now()}`
      onAddUserMessage(id, text)
      logUserInput(text)
      dc.send(JSON.stringify({
        type: 'conversation.item.create',
        item: {
          type: 'message',
          role: 'user',
          content: [{ type: 'input_text', text }],
        },
      }))
      dc.send(JSON.stringify({ type: 'response.create' }))
    },
    [onAddUserMessage, logUserInput]
  )

  return { isConnected, status, error, startSession, endSession, sendTextMessage }
}

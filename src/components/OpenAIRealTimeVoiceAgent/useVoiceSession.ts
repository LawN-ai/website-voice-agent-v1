'use client'

import { useState, useRef, useCallback } from 'react'
import type { AgentStatus } from './types'
import { getSystemPrompt } from './getSystemPrompt'

interface UseVoiceSessionProps {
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

  const handleDataChannelMessage = useCallback(
    (event: MessageEvent) => {
      try {
        const msg = JSON.parse(event.data as string)
        switch (msg.type) {
          case 'input_audio_buffer.speech_started':
            setStatus('listening')
            break
          case 'response.created':
            setStatus('thinking')
            break
          case 'response.output_audio.delta':
            setStatus('speaking')
            break
          case 'response.done':
            setStatus('idle')
            break
          case 'response.output_audio_transcript.delta':
            onAppendAssistantDelta(msg.response_id as string, msg.delta as string)
            break
          case 'response.output_audio_transcript.done':
            onFinaliseAssistantMessage(msg.response_id as string)
            break
          case 'conversation.item.input_audio_transcription.completed':
            // ⚠️ UNCONFIRMED EVENT — verify at runtime.
            // Step 1: Add a catch-all logger ABOVE this switch to print every event type:
            //   console.log('[oai-event]', msg.type, msg)
            // If this event fires: user speech bubbles will appear. Check msg keys match item_id/transcript.
            // If this event never fires: user speech bubbles will be silent — audio still works.
            onAddUserMessage(msg.item_id as string, msg.transcript as string)
            break
        }
      } catch {
        // Ignore malformed events
      }
    },
    [onAddUserMessage, onAppendAssistantDelta, onFinaliseAssistantMessage]
  )

  const startSession = useCallback(async () => {
    setError(null)
    try {
      const tokenRes = await fetch('/api/openai-ephemeral-token', { method: 'POST' })
      if (!tokenRes.ok) throw new Error('Failed to get ephemeral token')
      const sessionData = await tokenRes.json() as { value: string }
      const ephemeralKey = sessionData.value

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
            instructions: getSystemPrompt(),
            audio: {
              input: { turn_detection: { type: 'semantic_vad' } },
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
    onClearTranscript()
  }, [onClearTranscript])

  const sendTextMessage = useCallback(
    (text: string) => {
      const dc = dataChannelRef.current
      if (!dc || dc.readyState !== 'open') return
      const id = `text-${Date.now()}`
      onAddUserMessage(id, text)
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
    [onAddUserMessage]
  )

  return { isConnected, status, error, startSession, endSession, sendTextMessage }
}

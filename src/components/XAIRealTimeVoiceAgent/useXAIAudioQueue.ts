import { useRef, useCallback } from 'react'

interface UseXAIAudioQueueReturn {
  enqueue: (base64pcm: string) => void
  interrupt: () => void
}

export function useXAIAudioQueue(): UseXAIAudioQueueReturn {
  const audioContextRef = useRef<AudioContext | null>(null)
  const nextStartTimeRef = useRef<number>(0)
  const sourceNodesRef = useRef<AudioBufferSourceNode[]>([])

  const enqueue = useCallback((base64pcm: string) => {
    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext({ sampleRate: 24000 })
    }
    const ctx = audioContextRef.current

    // Decode base64 → Uint8Array
    const binary = atob(base64pcm)
    const uint8 = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      uint8[i] = binary.charCodeAt(i)
    }

    // Interpret as 16-bit signed PCM → Float32
    const int16 = new Int16Array(uint8.buffer)
    const float32 = new Float32Array(int16.length)
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768
    }

    // Create and schedule AudioBuffer
    const buffer = ctx.createBuffer(1, float32.length, 24000)
    buffer.getChannelData(0).set(float32)

    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    source.onended = () => {
      sourceNodesRef.current = sourceNodesRef.current.filter(sourceNode => sourceNode !== source)
    }
    sourceNodesRef.current.push(source)

    const startTime = Math.max(nextStartTimeRef.current, ctx.currentTime)
    source.start(startTime)
    nextStartTimeRef.current = startTime + buffer.duration
  }, [])

  const interrupt = useCallback(() => {
    sourceNodesRef.current.forEach(sourceNode => { try { sourceNode.stop() } catch { /* already stopped */ } })
    sourceNodesRef.current = []
    if (audioContextRef.current) {
      nextStartTimeRef.current = audioContextRef.current.currentTime
    }
  }, [])

  return { enqueue, interrupt }
}

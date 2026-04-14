# OpenAI Realtime Voice Agent — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a self-contained floating voice agent widget (`OpenAIRealTimeVoiceAgent`) using the OpenAI Realtime API over WebRTC, with a near-black/amber UI, collapsible chat panel, transcript display, and feature-flag control.

**Architecture:** Component folder at `src/components/OpenAIRealTimeVoiceAgent/` containing UI, two custom hooks, a system prompt function, and shared types. A single Next.js API route at `/api/openai-ephemeral-token` generates short-lived tokens server-side. `layout.tsx` (Server Component) reads env flags to conditionally mount both voice widgets independently.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, lucide-react, Jest + @testing-library/react

---

## Troubleshooting Strategy

If implementation hits an unexpected API error, wrong event name, or changed endpoint during coding:

1. **WebSearch** — search `"OpenAI Realtime API WebRTC [specific topic] site:platform.openai.com OR site:developers.openai.com"` for the latest docs
2. **Re-fetch the guides** — the guides provided by the user are the authoritative source:
   - `https://developers.openai.com/api/docs/guides/realtime-webrtc`
   - `https://developers.openai.com/api/docs/guides/realtime-conversations`
   - `https://developers.openai.com/api/docs/guides/realtime`
3. **context7 MCP** — if available, use it to pull the latest OpenAI SDK/API reference
4. **Never assume** — do not use training data for API endpoint URLs, event names, or request body shapes. Always verify against the guides above first.

---

## File Map

| File | Action | Purpose |
|---|---|---|
| `src/components/OpenAIRealTimeVoiceAgent/types.ts` | Create | Shared TS interfaces: `TranscriptMessage`, `AgentStatus` |
| `src/components/OpenAIRealTimeVoiceAgent/getSystemPrompt.ts` | Create | Returns the system prompt string |
| `src/components/OpenAIRealTimeVoiceAgent/getSystemPrompt.test.ts` | Create | Unit tests for system prompt |
| `src/app/api/openai-ephemeral-token/route.ts` | Create | POST handler — calls OpenAI sessions API server-side |
| `src/app/api/openai-ephemeral-token/route.test.ts` | Create | Unit tests for the API route |
| `src/components/OpenAIRealTimeVoiceAgent/useTranscript.ts` | Create | Hook — accumulates transcript messages |
| `src/components/OpenAIRealTimeVoiceAgent/useTranscript.test.ts` | Create | Unit tests for transcript hook |
| `src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.ts` | Create | Hook — WebRTC lifecycle, ephemeral token, audio I/O |
| `src/components/OpenAIRealTimeVoiceAgent/index.tsx` | Create | Main UI component |
| `src/components/OpenAIRealTimeVoiceAgent/index.test.tsx` | Create | Render + interaction tests for the UI |
| `src/app/layout.tsx` | Modify | Conditionally mount both widgets via env flags |
| `.env.example` | Create | Documents required env vars |

---

## Task 1: Environment Setup

**Files:**
- Create: `.env.example`
- Create: `.env.local` (not committed — add to `.gitignore`)

- [ ] **Step 1: Check .gitignore has .env.local**

Read `.gitignore` and verify `.env.local` is listed. If it is missing, add it.

Expected: `.env.local` appears in `.gitignore` (Next.js projects include this by default).

- [ ] **Step 2: Create .env.example**

```
# Voice widget feature flags (read server-side in layout.tsx — no NEXT_PUBLIC_ prefix needed)
ENABLE_ELEVENLABS_WIDGET=true
ENABLE_OPENAI_VOICE_AGENT=true

# OpenAI API key — server-side only, never exposed to browser
OPENAI_API_KEY=sk-...

# OpenAI Realtime model — update here to switch model without touching code
OPENAI_REALTIME_MODEL=gpt-realtime-1.5
```

Save to `.env.example`.

- [ ] **Step 3: Create .env.local with your real values**

Copy `.env.example` to `.env.local` and fill in your real `OPENAI_API_KEY`. Set `ENABLE_OPENAI_VOICE_AGENT=true`. Keep `OPENAI_REALTIME_MODEL=gpt-realtime-1.5` unless you want to test a different model.

- [ ] **Step 4: Commit .env.example**

```bash
git add .env.example
git commit -m "chore: add .env.example with voice agent feature flags"
```

---

## Task 2: Types

**Files:**
- Create: `src/components/OpenAIRealTimeVoiceAgent/types.ts`

- [ ] **Step 1: Create types.ts**

```ts
export type AgentStatus = 'idle' | 'listening' | 'thinking' | 'speaking'

export interface TranscriptMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/OpenAIRealTimeVoiceAgent/types.ts
git commit -m "feat: add OpenAIRealTimeVoiceAgent types"
```

---

## Task 3: System Prompt

**Files:**
- Create: `src/components/OpenAIRealTimeVoiceAgent/getSystemPrompt.ts`
- Create: `src/components/OpenAIRealTimeVoiceAgent/getSystemPrompt.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/components/OpenAIRealTimeVoiceAgent/getSystemPrompt.test.ts
import { getSystemPrompt } from './getSystemPrompt'

describe('getSystemPrompt', () => {
  it('returns a non-empty string', () => {
    expect(typeof getSystemPrompt()).toBe('string')
    expect(getSystemPrompt().length).toBeGreaterThan(0)
  })

  it('mentions Dupa Health Insurance', () => {
    expect(getSystemPrompt()).toContain('Dupa Health Insurance')
  })
})
```

- [ ] **Step 2: Run the test to confirm it fails**

```bash
npx jest src/components/OpenAIRealTimeVoiceAgent/getSystemPrompt.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module './getSystemPrompt'`

- [ ] **Step 3: Implement getSystemPrompt.ts**

```ts
// src/components/OpenAIRealTimeVoiceAgent/getSystemPrompt.ts
export function getSystemPrompt(): string {
  return `You are a helpful health insurance assistant for Dupa Health Insurance. \
Help users understand their health cover options and answer questions about hospital \
and extras cover products. Be concise, friendly, and professional.`
}
```

- [ ] **Step 4: Run the test to confirm it passes**

```bash
npx jest src/components/OpenAIRealTimeVoiceAgent/getSystemPrompt.test.ts --no-coverage
```

Expected: PASS — 2 tests pass

- [ ] **Step 5: Commit**

```bash
git add src/components/OpenAIRealTimeVoiceAgent/getSystemPrompt.ts src/components/OpenAIRealTimeVoiceAgent/getSystemPrompt.test.ts
git commit -m "feat: add getSystemPrompt for OpenAI voice agent"
```

---

## Task 4: Ephemeral Token API Route

**Files:**
- Create: `src/app/api/openai-ephemeral-token/route.ts`
- Create: `src/app/api/openai-ephemeral-token/route.test.ts`

The route calls `POST https://api.openai.com/v1/realtime/client_secrets` with the server-side `OPENAI_API_KEY`. The response contains `value` — the ephemeral key the browser uses for WebRTC authentication. Source: https://developers.openai.com/api/docs/guides/realtime-webrtc

- [ ] **Step 1: Write the failing tests**

```ts
// src/app/api/openai-ephemeral-token/route.test.ts
import { POST } from './route'

const originalFetch = global.fetch

describe('POST /api/openai-ephemeral-token', () => {
  beforeEach(() => {
    process.env.OPENAI_REALTIME_MODEL = 'gpt-realtime-1.5'
  })

  afterEach(() => {
    global.fetch = originalFetch
    delete process.env.OPENAI_API_KEY
    delete process.env.OPENAI_REALTIME_MODEL
  })

  it('returns 500 when OPENAI_API_KEY is not set', async () => {
    delete process.env.OPENAI_API_KEY
    const response = await POST()
    expect(response.status).toBe(500)
    const body = await response.json()
    expect(body.error).toBe('OPENAI_API_KEY not configured')
  })

  it('returns 500 when OPENAI_REALTIME_MODEL is not set', async () => {
    process.env.OPENAI_API_KEY = 'test-key'
    delete process.env.OPENAI_REALTIME_MODEL
    const response = await POST()
    expect(response.status).toBe(500)
    const body = await response.json()
    expect(body.error).toBe('OPENAI_REALTIME_MODEL not configured')
  })

  it('passes the model from env nested inside session body', async () => {
    process.env.OPENAI_API_KEY = 'test-key'
    process.env.OPENAI_REALTIME_MODEL = 'gpt-realtime-1.5'
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ value: 'ek_test_123' }),
    } as unknown as Response)
    global.fetch = mockFetch

    await POST()

    const body = JSON.parse(mockFetch.mock.calls[0][1].body as string)
    expect(body.session.model).toBe('gpt-realtime-1.5')
    expect(body.session.type).toBe('realtime')
  })

  it('returns the ephemeral token value on success', async () => {
    process.env.OPENAI_API_KEY = 'test-key'
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ value: 'ek_test_123' }),
    } as unknown as Response)

    const response = await POST()
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.value).toBe('ek_test_123')
  })

  it('returns the upstream error status when OpenAI call fails', async () => {
    process.env.OPENAI_API_KEY = 'test-key'
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
    } as unknown as Response)

    const response = await POST()
    expect(response.status).toBe(401)
    const body = await response.json()
    expect(body.error).toBe('Failed to create session')
  })
})
```

- [ ] **Step 2: Run the tests to confirm they fail**

```bash
npx jest src/app/api/openai-ephemeral-token/route.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module './route'`

- [ ] **Step 3: Implement the route**

```ts
// src/app/api/openai-ephemeral-token/route.ts
export async function POST(): Promise<Response> {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    return Response.json({ error: 'OPENAI_API_KEY not configured' }, { status: 500 })
  }

  const model = process.env.OPENAI_REALTIME_MODEL
  if (!model) {
    return Response.json({ error: 'OPENAI_REALTIME_MODEL not configured' }, { status: 500 })
  }

  // Endpoint and request body verified against:
  // https://developers.openai.com/api/docs/guides/realtime-webrtc
  const upstream = await fetch('https://api.openai.com/v1/realtime/client_secrets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      session: {
        type: 'realtime',
        model,
        audio: { output: { voice: 'marin' } },
      },
    }),
  })

  if (!upstream.ok) {
    return Response.json({ error: 'Failed to create session' }, { status: upstream.status })
  }

  const data = await upstream.json()
  return Response.json(data)
}
```

- [ ] **Step 4: Run the tests to confirm they pass**

```bash
npx jest src/app/api/openai-ephemeral-token/route.test.ts --no-coverage
```

Expected: PASS — 3 tests pass

- [ ] **Step 5: Commit**

```bash
git add src/app/api/openai-ephemeral-token/route.ts src/app/api/openai-ephemeral-token/route.test.ts
git commit -m "feat: add /api/openai-ephemeral-token route"
```

---

## Task 5: useTranscript Hook

**Files:**
- Create: `src/components/OpenAIRealTimeVoiceAgent/useTranscript.ts`
- Create: `src/components/OpenAIRealTimeVoiceAgent/useTranscript.test.ts`

- [ ] **Step 1: Write the failing tests**

```ts
// src/components/OpenAIRealTimeVoiceAgent/useTranscript.test.ts
import { renderHook, act } from '@testing-library/react'
import { useTranscript } from './useTranscript'

describe('useTranscript', () => {
  it('starts with empty messages', () => {
    const { result } = renderHook(() => useTranscript())
    expect(result.current.messages).toEqual([])
  })

  it('adds a user message', () => {
    const { result } = renderHook(() => useTranscript())
    act(() => { result.current.addUserMessage('u-1', 'Hello') })
    expect(result.current.messages).toEqual([
      { id: 'u-1', role: 'user', text: 'Hello' },
    ])
  })

  it('creates a new assistant message on first delta', () => {
    const { result } = renderHook(() => useTranscript())
    act(() => { result.current.appendAssistantDelta('a-1', 'Hi') })
    expect(result.current.messages).toEqual([
      { id: 'a-1', role: 'assistant', text: 'Hi' },
    ])
  })

  it('accumulates deltas onto the same assistant message', () => {
    const { result } = renderHook(() => useTranscript())
    act(() => { result.current.appendAssistantDelta('a-1', 'Hello') })
    act(() => { result.current.appendAssistantDelta('a-1', ' world') })
    expect(result.current.messages).toHaveLength(1)
    expect(result.current.messages[0].text).toBe('Hello world')
  })

  it('preserves message order across roles', () => {
    const { result } = renderHook(() => useTranscript())
    act(() => { result.current.addUserMessage('u-1', 'Hello') })
    act(() => { result.current.appendAssistantDelta('a-1', 'Hi') })
    act(() => { result.current.addUserMessage('u-2', 'Thanks') })
    expect(result.current.messages).toHaveLength(3)
    expect(result.current.messages.map(m => m.role)).toEqual(['user', 'assistant', 'user'])
  })

  it('clears all messages', () => {
    const { result } = renderHook(() => useTranscript())
    act(() => { result.current.addUserMessage('u-1', 'Hello') })
    act(() => { result.current.clear() })
    expect(result.current.messages).toEqual([])
  })
})
```

- [ ] **Step 2: Run the tests to confirm they fail**

```bash
npx jest src/components/OpenAIRealTimeVoiceAgent/useTranscript.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module './useTranscript'`

- [ ] **Step 3: Implement useTranscript.ts**

```ts
// src/components/OpenAIRealTimeVoiceAgent/useTranscript.ts
import { useState, useCallback } from 'react'
import type { TranscriptMessage } from './types'

interface UseTranscriptReturn {
  messages: TranscriptMessage[]
  addUserMessage: (id: string, text: string) => void
  appendAssistantDelta: (id: string, delta: string) => void
  finaliseAssistantMessage: (id: string) => void
  clear: () => void
}

export function useTranscript(): UseTranscriptReturn {
  const [messages, setMessages] = useState<TranscriptMessage[]>([])

  const addUserMessage = useCallback((id: string, text: string) => {
    setMessages(prev => [...prev, { id, role: 'user', text }])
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

  // Message is already fully built via deltas — no action needed on finalise
  const finaliseAssistantMessage = useCallback((_id: string) => {}, [])

  const clear = useCallback(() => { setMessages([]) }, [])

  return { messages, addUserMessage, appendAssistantDelta, finaliseAssistantMessage, clear }
}
```

- [ ] **Step 4: Run the tests to confirm they pass**

```bash
npx jest src/components/OpenAIRealTimeVoiceAgent/useTranscript.test.ts --no-coverage
```

Expected: PASS — 6 tests pass

- [ ] **Step 5: Commit**

```bash
git add src/components/OpenAIRealTimeVoiceAgent/useTranscript.ts src/components/OpenAIRealTimeVoiceAgent/useTranscript.test.ts
git commit -m "feat: add useTranscript hook with unit tests"
```

---

## Task 6: useVoiceSession Hook

**Files:**
- Create: `src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.ts`

WebRTC and browser media APIs cannot be meaningfully unit-tested in JSDOM. This hook is verified by manual QA in Task 9.

- [ ] **Step 1: Implement useVoiceSession.ts**

```ts
// src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.ts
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
        // Event names verified against:
        // https://developers.openai.com/api/docs/guides/realtime-conversations
        switch (msg.type) {
          case 'input_audio_buffer.speech_started':
            // VAD detected user started speaking
            setStatus('listening')
            break
          case 'response.created':
            setStatus('thinking')
            break
          case 'response.output_audio.delta':
            // Agent is streaming audio — confirmed event name
            setStatus('speaking')
            break
          case 'response.done':
            setStatus('idle')
            break
          case 'response.output_audio_transcript.delta':
            // Assistant speech transcript streaming — confirmed event name
            onAppendAssistantDelta(msg.response_id as string, msg.delta as string)
            break
          case 'response.output_audio_transcript.done':
            // Assistant speech transcript complete — confirmed event name
            onFinaliseAssistantMessage(msg.response_id as string)
            break
          case 'conversation.item.input_audio_transcription.completed':
            // ⚠️ UNCONFIRMED EVENT — verify at runtime.
            // Step 1: Add a catch-all logger ABOVE this switch to print every event type:
            //   console.log('[oai-event]', msg.type, msg)
            // If this event fires: user speech bubbles will appear. Check msg keys match item_id/transcript.
            // If this event never fires: user speech bubbles will be silent — audio still works.
            //
            // FALLBACK (if event never fires):
            // Capture the raw audio from the microphone stream and send it to a separate
            // transcription API call (e.g. POST /api/openai-transcribe using gpt-4o-mini-transcribe
            // or whisper-1). This would be a separate Task added after Phase 1 QA confirms the issue.
            // Do NOT implement the fallback upfront — verify the event first.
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
      // 1. Get ephemeral token from our server-side route
      const tokenRes = await fetch('/api/openai-ephemeral-token', { method: 'POST' })
      if (!tokenRes.ok) throw new Error('Failed to get ephemeral token')
      // Response shape: { value: "ek_..." } — verified against realtime-webrtc guide
      const sessionData = await tokenRes.json() as { value: string }
      const ephemeralKey = sessionData.value

      // 2. Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })

      // 3. Create RTCPeerConnection
      const pc = new RTCPeerConnection()
      peerConnectionRef.current = pc

      // 4. Wire remote audio track to an Audio element for playback
      const audio = new Audio()
      audio.autoplay = true
      audioRef.current = audio
      pc.ontrack = (e) => {
        audio.srcObject = e.streams[0]
      }

      // 5. Add local microphone track
      stream.getTracks().forEach(track => pc.addTrack(track, stream))

      // 6. Create data channel for OpenAI events (transcripts, status)
      const dc = pc.createDataChannel('oai-events')
      dataChannelRef.current = dc
      dc.onmessage = handleDataChannelMessage
      dc.onopen = () => {
        // session.update structure verified against:
        // https://developers.openai.com/api/docs/guides/realtime-conversations
        // Note: in WebRTC mode the audio format is handled by the browser — no need to set audio.input.format
        // Note: user speech transcription config is unconfirmed — log all dc messages at runtime
        // to discover the correct config if user bubbles are missing.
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

      // 7. SDP offer/answer with OpenAI Realtime API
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
    // Stop all tracks to release the microphone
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
```

- [ ] **Step 2: Commit**

```bash
git add src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.ts
git commit -m "feat: add useVoiceSession WebRTC hook"
```

---

## Task 7: Main UI Component

**Files:**
- Create: `src/components/OpenAIRealTimeVoiceAgent/index.tsx`
- Create: `src/components/OpenAIRealTimeVoiceAgent/index.test.tsx`

- [ ] **Step 1: Write the failing tests**

```tsx
// src/components/OpenAIRealTimeVoiceAgent/index.test.tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OpenAIRealTimeVoiceAgent } from './index'

describe('OpenAIRealTimeVoiceAgent', () => {
  it('renders the collapsed icon button by default', () => {
    render(<OpenAIRealTimeVoiceAgent />)
    expect(screen.getByRole('button', { name: /open ai assistant/i })).toBeInTheDocument()
  })

  it('has data-component attribute on the collapsed icon', () => {
    render(<OpenAIRealTimeVoiceAgent />)
    expect(
      document.querySelector('[data-component="OpenAIRealTimeVoiceAgent"]')
    ).toBeInTheDocument()
  })

  it('expands the panel when the icon is clicked', async () => {
    const user = userEvent.setup()
    render(<OpenAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open ai assistant/i }))
    expect(screen.getByText('AI Assistant')).toBeInTheDocument()
  })

  it('has data-component attribute on the expanded panel', async () => {
    const user = userEvent.setup()
    render(<OpenAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open ai assistant/i }))
    expect(
      document.querySelector('[data-component="OpenAIRealTimeVoiceAgent"]')
    ).toBeInTheDocument()
  })

  it('collapses the panel when the collapse button is clicked', async () => {
    const user = userEvent.setup()
    render(<OpenAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open ai assistant/i }))
    await user.click(screen.getByRole('button', { name: /collapse assistant/i }))
    expect(screen.queryByText('AI Assistant')).not.toBeInTheDocument()
  })

  it('shows voice-off toggle button when panel is open', async () => {
    const user = userEvent.setup()
    render(<OpenAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open ai assistant/i }))
    expect(screen.getByRole('button', { name: /turn on voice/i })).toBeInTheDocument()
  })

  it('disables the text input when voice is off', async () => {
    const user = userEvent.setup()
    render(<OpenAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open ai assistant/i }))
    expect(screen.getByPlaceholderText(/enable voice first/i)).toBeDisabled()
  })

  it('disables the send button when voice is off', async () => {
    const user = userEvent.setup()
    render(<OpenAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open ai assistant/i }))
    expect(screen.getByRole('button', { name: /send message/i })).toBeDisabled()
  })
})
```

- [ ] **Step 2: Run the tests to confirm they fail**

```bash
npx jest src/components/OpenAIRealTimeVoiceAgent/index.test.tsx --no-coverage
```

Expected: FAIL — `Cannot find module './index'`

- [ ] **Step 3: Implement index.tsx**

```tsx
// src/components/OpenAIRealTimeVoiceAgent/index.tsx
'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Mic, MicOff, ChevronDown, Send, Bot } from 'lucide-react'
import { useTranscript } from './useTranscript'
import { useVoiceSession } from './useVoiceSession'
import type { TranscriptMessage, AgentStatus } from './types'

function getStatusLabel(status: AgentStatus): string {
  switch (status) {
    case 'listening': return 'Listening...'
    case 'thinking': return 'Thinking...'
    case 'speaking': return 'Speaking...'
    default: return ''
  }
}

interface MessageBubbleProps {
  message: TranscriptMessage
}

function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user'
  return (
    <div className={`flex mb-2 ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${
          isUser ? 'bg-[#374151] text-[#f9fafb]' : 'bg-[#1f2937] text-[#f3f4f6]'
        }`}
      >
        {message.text}
      </div>
    </div>
  )
}

interface StatusIndicatorProps {
  status: AgentStatus
}

function StatusIndicator({ status }: StatusIndicatorProps) {
  const label = getStatusLabel(status)
  if (!label) return null
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5">
      <span className="w-2 h-2 rounded-full bg-[#f59e0b] animate-pulse" />
      <span className="text-xs text-[#9ca3af]">{label}</span>
    </div>
  )
}

export function OpenAIRealTimeVoiceAgent() {
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const [isVoiceOn, setIsVoiceOn] = useState(false)
  const [textInput, setTextInput] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const { messages, addUserMessage, appendAssistantDelta, finaliseAssistantMessage, clear } =
    useTranscript()

  const { isConnected, status, error, startSession, endSession, sendTextMessage } =
    useVoiceSession({
      onAddUserMessage: addUserMessage,
      onAppendAssistantDelta: appendAssistantDelta,
      onFinaliseAssistantMessage: finaliseAssistantMessage,
      onClearTranscript: clear,
    })

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleVoiceToggle = useCallback(async () => {
    if (isVoiceOn) {
      endSession()
      setIsVoiceOn(false)
    } else {
      await startSession()
      setIsVoiceOn(true)
    }
  }, [isVoiceOn, startSession, endSession])

  const handleSendText = useCallback(() => {
    const trimmed = textInput.trim()
    if (!trimmed || !isConnected) return
    sendTextMessage(trimmed)
    setTextInput('')
  }, [textInput, isConnected, sendTextMessage])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSendText()
      }
    },
    [handleSendText]
  )

  if (!isPanelOpen) {
    return (
      <button
        data-component="OpenAIRealTimeVoiceAgent"
        onClick={() => setIsPanelOpen(true)}
        aria-label="Open AI assistant"
        className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-[#111827] border-2 border-[#f59e0b] flex items-center justify-center shadow-lg hover:scale-105 transition-transform"
      >
        <Bot className="w-6 h-6 text-[#f9fafb]" />
      </button>
    )
  }

  return (
    <div
      data-component="OpenAIRealTimeVoiceAgent"
      className="fixed bottom-6 right-6 z-50 w-[300px] max-sm:w-[calc(100vw-24px)] max-sm:right-3 bg-[#111827] border border-[#374151] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      style={{ height: '420px' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#374151] flex-shrink-0">
        <span className="text-sm font-semibold text-[#f9fafb]">AI Assistant</span>
        <button
          onClick={() => setIsPanelOpen(false)}
          aria-label="Collapse assistant"
          className="text-[#9ca3af] hover:text-[#f9fafb] transition-colors"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      {/* Transcript */}
      <div className="flex-1 overflow-y-auto px-3 py-3">
        {messages.length === 0 && (
          <p className="text-xs text-[#6b7280] text-center mt-4">
            Toggle the mic to start talking
          </p>
        )}
        {messages.map(msg => (
          <MessageBubble key={msg.id} message={msg} />
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Status indicator */}
      <StatusIndicator status={status} />

      {/* Error */}
      {error && (
        <p className="text-xs text-red-400 px-3 pb-1">{error}</p>
      )}

      {/* Controls */}
      <div className="border-t border-[#374151] p-3 flex flex-col gap-2 flex-shrink-0">
        <button
          onClick={handleVoiceToggle}
          aria-label={isVoiceOn ? 'Turn off voice' : 'Turn on voice'}
          className={`flex items-center gap-2 text-sm font-medium px-3 py-2 rounded-lg transition-colors ${
            isVoiceOn
              ? 'bg-[#f59e0b] text-[#111827]'
              : 'bg-[#1f2937] text-[#9ca3af] hover:text-[#f9fafb]'
          }`}
        >
          {isVoiceOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          {isVoiceOn ? 'Voice On' : 'Voice Off'}
        </button>

        <div className="flex gap-2">
          <input
            type="text"
            value={textInput}
            onChange={e => setTextInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={!isConnected}
            placeholder={isConnected ? 'Type a message...' : 'Enable voice first'}
            className="flex-1 bg-[#1f2937] text-[#f9fafb] placeholder-[#6b7280] text-sm rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-[#f59e0b] disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <button
            onClick={handleSendText}
            disabled={!isConnected || !textInput.trim()}
            aria-label="Send message"
            className="bg-[#f59e0b] text-[#111827] rounded-lg px-3 py-2 hover:bg-[#d97706] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Run the tests to confirm they pass**

```bash
npx jest src/components/OpenAIRealTimeVoiceAgent/index.test.tsx --no-coverage
```

Expected: PASS — 8 tests pass

- [ ] **Step 5: Commit**

```bash
git add src/components/OpenAIRealTimeVoiceAgent/index.tsx src/components/OpenAIRealTimeVoiceAgent/index.test.tsx
git commit -m "feat: add OpenAIRealTimeVoiceAgent UI component with tests"
```

---

## Task 8: Feature Flag Wiring in layout.tsx

**Files:**
- Modify: `src/app/layout.tsx`

- [ ] **Step 1: Read the current layout.tsx**

Read `src/app/layout.tsx` to see the current imports and component mounts before editing.

- [ ] **Step 2: Update layout.tsx**

Add the import and conditional mount for `OpenAIRealTimeVoiceAgent`. The existing `ElevenLabsWidget` mount also gets wrapped in a feature flag check.

```tsx
import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import './globals.css'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { AppEventListener } from '@/components/layout/AppEventListener'
import { ElevenLabsWidget } from '@/components/layout/ElevenLabsWidget'
import { OpenAIRealTimeVoiceAgent } from '@/components/OpenAIRealTimeVoiceAgent'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'Dupa Health Insurance',
  description: 'Quality health cover for every stage of life',
}

interface RootLayoutProps {
  children: React.ReactNode
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <Navbar />
        <main id="main-content" tabIndex={-1} className="flex-1">
          {children}
        </main>
        <Footer />
        {process.env.ENABLE_ELEVENLABS_WIDGET === 'true' && <ElevenLabsWidget />}
        {process.env.ENABLE_OPENAI_VOICE_AGENT === 'true' && <OpenAIRealTimeVoiceAgent />}
        <AppEventListener />
      </body>
    </html>
  )
}
```

- [ ] **Step 3: Run the full test suite to confirm nothing is broken**

```bash
npx jest --no-coverage
```

Expected: All existing tests pass. New tests from Tasks 3–7 also pass.

- [ ] **Step 4: Commit**

```bash
git add src/app/layout.tsx
git commit -m "feat: wire OpenAIRealTimeVoiceAgent into layout with feature flag"
```

---

## Task 9: Update Changelog and README

**Files:**
- Modify: `changelog.md`
- Modify: `README.md`

- [ ] **Step 1: Update changelog.md**

Add under the `14-APR-2026` date header (create it if it doesn't exist):

```
14-APR-2026
- Added OpenAIRealTimeVoiceAgent: floating voice widget using OpenAI Realtime API over WebRTC with near-black/amber UI, collapsible chat panel, transcript display, and env-flag feature control
```

- [ ] **Step 2: Update README.md**

Add a section documenting the new component, its env vars, and how to enable/disable both voice widgets.

- [ ] **Step 3: Commit**

```bash
git add changelog.md README.md
git commit -m "docs: update changelog and README for OpenAI voice agent"
```

---

## Task 10: Manual QA Checklist

Start the dev server (`npm run dev`) and verify the following:

- [ ] `ENABLE_OPENAI_VOICE_AGENT=false` → widget icon does not appear on page
- [ ] `ENABLE_OPENAI_VOICE_AGENT=true` → near-black bot icon appears fixed bottom-right
- [ ] Clicking icon opens the chat panel (300px wide, 420px tall)
- [ ] Collapse button (⌄) returns panel to icon
- [ ] Text input is disabled and shows "Enable voice first" placeholder before voice is on
- [ ] Toggling voice ON requests microphone permission
- [ ] After microphone granted, voice toggle turns amber ("Voice On")
- [ ] Saying something produces a user transcript bubble
- [ ] Agent responds with audio and an assistant transcript bubble
- [ ] Status indicator cycles: Listening → Thinking → Speaking → hidden
- [ ] Toggling voice OFF ends session and clears transcript
- [ ] Text input becomes enabled after voice is toggled ON
- [ ] Typing and pressing Enter sends a message and clears the input
- [ ] On a small screen (< 640px), the panel expands to near-full width
- [ ] Both `ENABLE_ELEVENLABS_WIDGET=true` and `ENABLE_OPENAI_VOICE_AGENT=true` can be active simultaneously without conflict

### User Speech Transcript Verification

- [ ] After voice is toggled ON, open browser DevTools console
- [ ] Speak a sentence — confirm `[oai-event] conversation.item.input_audio_transcription.completed` appears in console
- [ ] If it appears: user speech bubbles should render. Done.
- [ ] If it does NOT appear: check console for any related event (e.g. `conversation.item.created`, `conversation.item.done`) that carries transcript text — update the `case` in `useVoiceSession.ts` to match

**If no event carries user transcript text at all — fallback plan:**

⚠️ Do NOT guess the implementation. Before writing any code:
1. Read the latest OpenAI audio transcription documentation to find the correct API method, endpoint, request format, and supported models (e.g. search "OpenAI audio transcription API" on https://developers.openai.com or use WebSearch)
2. Once the correct approach is confirmed from the docs, create a new Next.js API route (e.g. `src/app/api/openai-user-transcribe/route.ts`) that accepts the mic audio and calls the OpenAI transcription API server-side
3. In `useVoiceSession.ts`, after VAD fires `input_audio_buffer.speech_stopped`, collect recorded audio chunks from the mic stream and POST them to that route
4. On response, call `onAddUserMessage` with the returned transcript text
5. This is a separate task — only implement after runtime QA confirms the event never fires

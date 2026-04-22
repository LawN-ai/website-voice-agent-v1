# Langfuse Observability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add AI observability to the GeminiLiveVoiceAgent — each voice session creates a Langfuse session, each transcript event (user input, assistant output, tool call) creates a separate Langfuse trace linked by sessionId.

**Architecture:** A new `useLangfuseTrace` client hook fires fire-and-forget POST requests to `/api/langfuse/trace` when transcript events occur. The API route uses `@langfuse/tracing` with `startActiveObservation` to create Langfuse observations. OTel is initialised in `src/lib/langfuse-otel.ts` at module load time (standalone-safe pattern — no reliance on `instrumentation.ts`).

**Tech Stack:** `@langfuse/tracing`, `@langfuse/otel`, `@opentelemetry/sdk-trace-node`, `@opentelemetry/context-async-hooks`, `@opentelemetry/api`, Next.js App Router API routes, React hooks, Jest + `@testing-library/react`

**Spec:** `docs/superpowers/specs/2026-04-22-langfuse-observability-design.md`

---

## File Map

| File | Action | Responsibility |
|---|---|---|
| `src/lib/langfuse-otel.ts` | Create | OTel + Langfuse singleton — initialised at module load, not via `instrumentation.ts` |
| `src/app/api/langfuse/trace/route.ts` | Create | Receives trace events from client, creates Langfuse observations |
| `src/app/api/langfuse/trace/route.test.ts` | Create | Tests for all three observation types |
| `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.ts` | Create | Client hook — owns sessionId, fires fire-and-forget POSTs |
| `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.test.ts` | Create | Tests for initSession, logUserInput, logAssistantOutput, logToolCall |
| `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.ts` | Modify | Call useLangfuseTrace at lifecycle points; accumulate assistant text |
| `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.test.ts` | Modify | Add assertions for Langfuse calls |
| `next.config.ts` | Modify | Add `serverExternalPackages` for OTel/Langfuse packages |
| `.env.local` | Modify | Add `LANGFUSE_*` env vars |
| `.env.example` | Modify | Add `LANGFUSE_*` env vars with placeholder values |

---

## Task 1: Install dependencies and update infrastructure config

**Files:**
- Modify: `package.json` (via npm install)
- Modify: `next.config.ts`
- Modify: `.env.local`
- Modify: `.env.example`

- [ ] **Step 1: Install Langfuse and OTel packages**

```bash
npm install @langfuse/tracing @langfuse/otel @opentelemetry/sdk-trace-node @opentelemetry/context-async-hooks
```

Expected: packages added to `node_modules` and `package.json` dependencies.

- [ ] **Step 2: Update `next.config.ts` with serverExternalPackages**

Replace the entire file with:

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    '@langfuse/tracing',
    '@langfuse/otel',
    '@opentelemetry/sdk-trace-node',
    '@opentelemetry/context-async-hooks',
  ],
};

export default nextConfig;
```

- [ ] **Step 3: Add Langfuse env vars to `.env.local`**

Append to the end of `.env.local`:

```env
# Langfuse Observability
LANGFUSE_SECRET_KEY=sk-lf-...
LANGFUSE_PUBLIC_KEY=pk-lf-...
LANGFUSE_HOST=https://cloud.langfuse.com
LANGFUSE_ENV=local
LANGFUSE_AGENT_TYPE=gemini-live-voice
LANGFUSE_MODEL=gemini-3.1-flash-live-preview
```

- [ ] **Step 4: Add Langfuse env vars to `.env.example`**

Append to the end of `.env.example`:

```env
# Langfuse Observability
LANGFUSE_SECRET_KEY=sk-lf-...
LANGFUSE_PUBLIC_KEY=pk-lf-...
LANGFUSE_HOST=https://cloud.langfuse.com
LANGFUSE_ENV=local
LANGFUSE_AGENT_TYPE=gemini-live-voice
LANGFUSE_MODEL=gemini-3.1-flash-live-preview
```

- [ ] **Step 5: Commit**

```bash
git add next.config.ts .env.example package.json package-lock.json
git commit -m "chore: install Langfuse/OTel deps and update next.config serverExternalPackages"
```

Note: Do NOT commit `.env.local` — it contains real keys.

---

## Task 2: Create `src/lib/langfuse-otel.ts` singleton

**Files:**
- Create: `src/lib/langfuse-otel.ts`

This is the standalone-safe OTel initialisation pattern. It initialises at module load time so it runs when the API route first imports it — regardless of whether Next.js's `instrumentation.ts` `register()` hook fires (it doesn't in standalone builds).

- [ ] **Step 1: Create `src/lib/langfuse-otel.ts`**

```ts
import { LangfuseSpanProcessor } from '@langfuse/otel'
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node'
import { setLangfuseTracerProvider } from '@langfuse/tracing'
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks'
import { context } from '@opentelemetry/api'

// exportMode: "immediate" exports each span as soon as it ends rather than batching.
// Required in short-lived serverless environments where batch flush may not fire.
export const langfuseSpanProcessor = new LangfuseSpanProcessor({
  exportMode: 'immediate',
})

// Initialise OTel at module load time — not via instrumentation.ts.
// instrumentation.ts register() is never called in Next.js standalone builds.
// Importing this file from the API route guarantees initialisation before any trace.
const tracerProvider = new NodeTracerProvider({
  spanProcessors: [langfuseSpanProcessor],
})

// setLangfuseTracerProvider stores the provider in globalThis[Symbol.for("langfuse")].
// Langfuse checks this FIRST, making it independent of any global OTel provider.
setLangfuseTracerProvider(tracerProvider)

// AsyncLocalStorageContextManager is required for sessionId propagation in v5.
// Without it, the default NoopContextManager silently discards context across
// async/await boundaries, meaning sessionId never appears on spans.
const contextManager = new AsyncLocalStorageContextManager()
contextManager.enable()
context.setGlobalContextManager(contextManager)
```

- [ ] **Step 2: Run the existing test suite to confirm nothing is broken**

```bash
npm test
```

Expected: all existing tests pass. (`langfuse-otel.ts` has no tests — it is a side-effect module and is verified through the route tests in Task 3.)

- [ ] **Step 3: Commit**

```bash
git add src/lib/langfuse-otel.ts
git commit -m "feat: add langfuse-otel.ts OTel singleton with standalone-safe initialisation"
```

---

## Task 3: Create `/api/langfuse/trace` route with tests

**Files:**
- Create: `src/app/api/langfuse/trace/route.ts`
- Create: `src/app/api/langfuse/trace/route.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/app/api/langfuse/trace/route.test.ts`:

```ts
import { POST } from './route'

const mockStartActiveObservation = jest.fn()
const mockForceFlush = jest.fn().mockResolvedValue(undefined)

jest.mock('@langfuse/tracing', () => ({
  startActiveObservation: (...args: unknown[]) => mockStartActiveObservation(...args),
}))

jest.mock('@/lib/langfuse-otel', () => ({
  langfuseSpanProcessor: { forceFlush: () => mockForceFlush() },
}))

beforeEach(() => {
  jest.clearAllMocks()
  mockStartActiveObservation.mockImplementation(
    async (_name: string, callback: (span: any) => Promise<void>) => {
      await callback({ update: jest.fn() })
    }
  )
  process.env.LANGFUSE_ENV = 'test'
  process.env.LANGFUSE_AGENT_TYPE = 'gemini-live-voice'
  process.env.LANGFUSE_MODEL = 'gemini-3.1-flash-live-preview'
})

function makeRequest(body: object): Request {
  return new Request('http://localhost/api/langfuse/trace', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('POST /api/langfuse/trace', () => {
  it('returns 200 for user_input type', async () => {
    const res = await POST(makeRequest({ type: 'user_input', sessionId: 'sess-1', text: 'hello' }))
    expect(res.status).toBe(200)
  })

  it('calls startActiveObservation with name "user-input" and asType "event" for user_input', async () => {
    await POST(makeRequest({ type: 'user_input', sessionId: 'sess-1', text: 'hello' }))
    expect(mockStartActiveObservation).toHaveBeenCalledWith(
      'user-input',
      expect.any(Function),
      expect.objectContaining({ asType: 'event', sessionId: 'sess-1' })
    )
  })

  it('calls startActiveObservation with name "assistant-output" and asType "generation" for assistant_output', async () => {
    await POST(makeRequest({ type: 'assistant_output', sessionId: 'sess-1', text: 'Hi there' }))
    expect(mockStartActiveObservation).toHaveBeenCalledWith(
      'assistant-output',
      expect.any(Function),
      expect.objectContaining({ asType: 'generation', sessionId: 'sess-1' })
    )
  })

  it('calls startActiveObservation with toolName and asType "tool" for tool_call', async () => {
    await POST(makeRequest({
      type: 'tool_call',
      sessionId: 'sess-1',
      toolName: 'navigate_to_page',
      args: { page: '/hospital-cover' },
      result: '{"status":"success"}',
    }))
    expect(mockStartActiveObservation).toHaveBeenCalledWith(
      'navigate_to_page',
      expect.any(Function),
      expect.objectContaining({ asType: 'tool', sessionId: 'sess-1' })
    )
  })

  it('includes environment and agent_type in tags', async () => {
    await POST(makeRequest({ type: 'user_input', sessionId: 'sess-1', text: 'hi' }))
    expect(mockStartActiveObservation).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Function),
      expect.objectContaining({ tags: expect.arrayContaining(['test', 'gemini-live-voice']) })
    )
  })

  it('includes model in metadata', async () => {
    await POST(makeRequest({ type: 'user_input', sessionId: 'sess-1', text: 'hi' }))
    expect(mockStartActiveObservation).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Function),
      expect.objectContaining({ metadata: { model: 'gemini-3.1-flash-live-preview' } })
    )
  })

  it('calls forceFlush after the observation', async () => {
    await POST(makeRequest({ type: 'user_input', sessionId: 'sess-1', text: 'hi' }))
    expect(mockForceFlush).toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm test -- src/app/api/langfuse/trace/route.test.ts
```

Expected: FAIL — `Cannot find module './route'`

- [ ] **Step 3: Create `src/app/api/langfuse/trace/route.ts`**

```ts
import { langfuseSpanProcessor } from '@/lib/langfuse-otel'
import { startActiveObservation } from '@langfuse/tracing'

interface TracePayload {
  type: 'user_input' | 'assistant_output' | 'tool_call'
  sessionId: string
  text?: string
  toolName?: string
  args?: Record<string, unknown>
  result?: string
}

export async function POST(req: Request): Promise<Response> {
  const body = await req.json() as TracePayload

  const env = process.env.LANGFUSE_ENV ?? 'local'
  const agentType = process.env.LANGFUSE_AGENT_TYPE ?? 'gemini-live-voice'
  const model = process.env.LANGFUSE_MODEL ?? ''
  const tags = [env, agentType]
  const metadata = { model }
  const sessionId = body.sessionId

  if (body.type === 'user_input') {
    await startActiveObservation(
      'user-input',
      async (span) => { span.update({ input: body.text }) },
      { asType: 'event', sessionId, tags, metadata }
    )
  } else if (body.type === 'assistant_output') {
    await startActiveObservation(
      'assistant-output',
      async (span) => { span.update({ output: body.text, model }) },
      { asType: 'generation', sessionId, tags, metadata }
    )
  } else if (body.type === 'tool_call') {
    await startActiveObservation(
      body.toolName ?? 'tool-call',
      async (span) => { span.update({ input: body.args, output: body.result }) },
      { asType: 'tool', sessionId, tags, metadata }
    )
  }

  await langfuseSpanProcessor.forceFlush()
  return new Response('ok', { status: 200 })
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- src/app/api/langfuse/trace/route.test.ts
```

Expected: all 7 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/api/langfuse/trace/route.ts src/app/api/langfuse/trace/route.test.ts
git commit -m "feat: add /api/langfuse/trace route with startActiveObservation for all event types"
```

---

## Task 4: Create `useLangfuseTrace` hook with tests

**Files:**
- Create: `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.ts`
- Create: `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.test.ts`:

```ts
import { renderHook, act } from '@testing-library/react'
import { useLangfuseTrace } from './useLangfuseTrace'

beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true }) as unknown as typeof fetch
  jest.spyOn(globalThis.crypto, 'randomUUID').mockReturnValue('test-uuid-1234' as any)
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('useLangfuseTrace', () => {
  it('does not call fetch before initSession is called', () => {
    const { result } = renderHook(() => useLangfuseTrace())
    act(() => { result.current.logUserInput('hello') })
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('initSession generates a sessionId', () => {
    const { result } = renderHook(() => useLangfuseTrace())
    act(() => { result.current.initSession() })
    act(() => { result.current.logUserInput('hello') })
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/langfuse/trace',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"sessionId":"test-uuid-1234"'),
      })
    )
  })

  it('logUserInput fires POST with type user_input and text', () => {
    const { result } = renderHook(() => useLangfuseTrace())
    act(() => { result.current.initSession() })
    act(() => { result.current.logUserInput('what plans do you have?') })
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/langfuse/trace',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"type":"user_input"'),
      })
    )
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/langfuse/trace',
      expect.objectContaining({
        body: expect.stringContaining('"text":"what plans do you have?"'),
      })
    )
  })

  it('logAssistantOutput fires POST with type assistant_output and text', () => {
    const { result } = renderHook(() => useLangfuseTrace())
    act(() => { result.current.initSession() })
    act(() => { result.current.logAssistantOutput('We have Bronze and Silver plans.') })
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/langfuse/trace',
      expect.objectContaining({
        body: expect.stringContaining('"type":"assistant_output"'),
      })
    )
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/langfuse/trace',
      expect.objectContaining({
        body: expect.stringContaining('"text":"We have Bronze and Silver plans."'),
      })
    )
  })

  it('logToolCall fires POST with type tool_call, toolName, args, and result', () => {
    const { result } = renderHook(() => useLangfuseTrace())
    act(() => { result.current.initSession() })
    act(() => {
      result.current.logToolCall(
        'navigate_to_page',
        { page: '/hospital-cover' },
        '{"status":"success"}'
      )
    })
    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body)
    expect(body.type).toBe('tool_call')
    expect(body.toolName).toBe('navigate_to_page')
    expect(body.args).toEqual({ page: '/hospital-cover' })
    expect(body.result).toBe('{"status":"success"}')
  })

  it('logUserInput after a second initSession uses the new sessionId', () => {
    jest.spyOn(globalThis.crypto, 'randomUUID')
      .mockReturnValueOnce('session-one' as any)
      .mockReturnValueOnce('session-two' as any)

    const { result } = renderHook(() => useLangfuseTrace())
    act(() => { result.current.initSession() })
    act(() => { result.current.initSession() })
    act(() => { result.current.logUserInput('hello') })

    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body)
    expect(body.sessionId).toBe('session-two')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm test -- src/components/GeminiLiveVoiceAgent/useLangfuseTrace.test.ts
```

Expected: FAIL — `Cannot find module './useLangfuseTrace'`

- [ ] **Step 3: Create `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.ts`**

```ts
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
    fetch('/api/langfuse/trace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, sessionId: sessionIdRef.current }),
    })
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
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- src/components/GeminiLiveVoiceAgent/useLangfuseTrace.test.ts
```

Expected: all 6 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/GeminiLiveVoiceAgent/useLangfuseTrace.ts src/components/GeminiLiveVoiceAgent/useLangfuseTrace.test.ts
git commit -m "feat: add useLangfuseTrace hook with fire-and-forget POST for all event types"
```

---

## Task 5: Integrate `useLangfuseTrace` into `useGeminiLiveSession`

**Files:**
- Modify: `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.ts`
- Modify: `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.test.ts`

**Context on the changes:**
- `initSession()` is called once `tokenData` is available (after the ephemeral token fetch) inside `startSession()`
- `logUserInput(text)` is called each time `inputTranscription` fires
- `logAssistantOutput(text)` is called on `turnComplete` — with the full accumulated assistant text, tracked via a new `assistantTextRef`
- `assistantTextRef` accumulates `outputTranscription` deltas and is reset after logging and on `interrupted`
- `logToolCall(name, args, result)` is called after each individual tool call completes, inside the `Promise.all` map

- [ ] **Step 1: Add new tests for Langfuse integration**

Add these tests to `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.test.ts`. Insert them inside the existing `describe('useGeminiLiveSession', ...)` block after all existing tests:

```ts
  it('calls fetch with user_input type when inputTranscription fires', async () => {
    const props = makeProps()
    const { result } = renderHook(() => useGeminiLiveSession(props))
    await act(async () => { await result.current.startSession() })
    await waitFor(() => expect(result.current.isConnected).toBe(true))

    const onmessage = mockConnect.mock.calls[0][0].callbacks.onmessage
    act(() => {
      onmessage({
        serverContent: { inputTranscription: { text: 'What plans do you have?' } },
      })
    })

    const langfuseCalls = (global.fetch as jest.Mock).mock.calls.filter(
      ([url]) => url === '/api/langfuse/trace'
    )
    expect(langfuseCalls.length).toBeGreaterThanOrEqual(1)
    const body = JSON.parse(langfuseCalls[0][1].body)
    expect(body.type).toBe('user_input')
    expect(body.text).toBe('What plans do you have?')
  })

  it('calls fetch with assistant_output on turnComplete with accumulated text', async () => {
    const props = makeProps()
    const { result } = renderHook(() => useGeminiLiveSession(props))
    await act(async () => { await result.current.startSession() })
    await waitFor(() => expect(result.current.isConnected).toBe(true))

    const onmessage = mockConnect.mock.calls[0][0].callbacks.onmessage
    act(() => {
      onmessage({ serverContent: { outputTranscription: { text: 'We have Bronze ' } } })
      onmessage({ serverContent: { outputTranscription: { text: 'and Silver plans.' } } })
      onmessage({ serverContent: { turnComplete: true } })
    })

    const langfuseCalls = (global.fetch as jest.Mock).mock.calls.filter(
      ([url]) => url === '/api/langfuse/trace'
    )
    const assistantCall = langfuseCalls.find(([, opts]) => {
      const b = JSON.parse(opts.body)
      return b.type === 'assistant_output'
    })
    expect(assistantCall).toBeDefined()
    const body = JSON.parse(assistantCall![1].body)
    expect(body.text).toBe('We have Bronze and Silver plans.')
  })
```

- [ ] **Step 2: Run the new tests to verify they fail**

```bash
npm test -- src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.test.ts
```

Expected: the two new tests FAIL, all existing tests still PASS.

- [ ] **Step 3: Update `useGeminiLiveSession.ts`**

Replace the full file contents with:

```ts
'use client'

import { useState, useRef, useCallback } from 'react'
import { GoogleGenAI } from '@google/genai'
import type { Modality, LiveServerMessage } from '@google/genai'
import type { AgentStatus } from './types'
import { getSystemPrompt } from './getGeminiSystemPrompt'
import { toolDefinitions, executeToolCall } from './useGeminiToolCalling'
import { useAudioQueue } from './useAudioQueue'
import { useLangfuseTrace } from './useLangfuseTrace'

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
```

- [ ] **Step 4: Run the full test suite**

```bash
npm test
```

Expected: ALL tests PASS — including the two new ones and all existing session tests.

- [ ] **Step 5: Commit**

```bash
git add src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.ts src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.test.ts
git commit -m "feat: integrate useLangfuseTrace into useGeminiLiveSession"
```

---

## Task 6: Update changelog and README

**Files:**
- Modify: `changelog.md`
- Modify: `README.md`

- [ ] **Step 1: Update `changelog.md`**

Add under a `22-APR-2026` date header (create if it doesn't exist):

```
22-APR-2026
- Added Langfuse AI observability to GeminiLiveVoiceAgent — voice sessions, user inputs, assistant outputs, and tool calls are traced via /api/langfuse/trace
```

- [ ] **Step 2: Update `README.md`**

Add a new section `## Langfuse Observability` before the existing `## Tech Stack` section (or at the end of the README if no natural location exists). Content:

```markdown
## Langfuse Observability

The `GeminiLiveVoiceAgent` is instrumented with [Langfuse](https://langfuse.com) for AI observability.

### What is traced

| Event | Langfuse type | Trigger |
|---|---|---|
| User speech transcript | Event (`user-input`) | Each `inputTranscription` from Gemini Live |
| Assistant response | Generation (`assistant-output`) | On `turnComplete` with fully assembled text |
| Tool call + result | Tool span (`<toolName>`) | After each tool executes |

All traces are grouped in a Langfuse **session** per voice session. Tags (`environment`, `agent_type`) and metadata (`model`) are attached to every trace for filtering.

### Setup

Add to `.env.local`:

\`\`\`env
LANGFUSE_SECRET_KEY=sk-lf-...
LANGFUSE_PUBLIC_KEY=pk-lf-...
LANGFUSE_HOST=https://cloud.langfuse.com
LANGFUSE_ENV=local
LANGFUSE_AGENT_TYPE=gemini-live-voice
LANGFUSE_MODEL=gemini-3.1-flash-live-preview
\`\`\`

Set `LANGFUSE_ENV=production` in your deployed environment config.
```

- [ ] **Step 3: Run full test suite one final time**

```bash
npm test
```

Expected: all tests PASS.

- [ ] **Step 4: Commit**

```bash
git add changelog.md README.md
git commit -m "docs: update README and changelog for Langfuse observability feature"
```

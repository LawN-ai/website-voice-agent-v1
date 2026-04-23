# Langfuse OpenAI Tracing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Langfuse observability to `OpenAIRealTimeVoiceAgent` by moving `useLangfuseTrace` to `src/lib/` and wiring it into `useVoiceSession.ts`.

**Architecture:** Move the shared hook to `src/lib/` so both voice agents can import it. Update the Gemini agent's import path. Wire the four trace calls (`initSession`, `logUserInput`, `logAssistantOutput`, `logToolCall`) into the appropriate events in `useVoiceSession.ts` using the same fire-and-forget pattern as the Gemini agent.

**Tech Stack:** React hooks, TypeScript, Jest + `@testing-library/react`, existing `/api/langfuse/trace` route (no backend changes).

---

## File Map

| File | Action | Purpose |
|---|---|---|
| `src/lib/useLangfuseTrace.ts` | Create (move) | Shared trace hook |
| `src/lib/useLangfuseTrace.test.ts` | Create (move) | Hook unit tests |
| `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.ts` | Delete | Replaced by `src/lib/` version |
| `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.test.ts` | Delete | Replaced by `src/lib/` version |
| `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.ts` | Modify | Update import path only |
| `src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.ts` | Modify | Add tracing wiring |
| `src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.test.ts` | Create | Integration tests (TDD) |

---

## Task 1: Move `useLangfuseTrace` to `src/lib/`

**Files:**
- Create: `src/lib/useLangfuseTrace.ts`
- Create: `src/lib/useLangfuseTrace.test.ts`
- Delete: `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.ts`
- Delete: `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.test.ts`
- Modify: `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.ts`

- [ ] **Step 1: Copy `useLangfuseTrace.ts` to `src/lib/`**

Create `src/lib/useLangfuseTrace.ts` with this exact content (unchanged from original):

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
```

- [ ] **Step 2: Copy `useLangfuseTrace.test.ts` to `src/lib/`**

Create `src/lib/useLangfuseTrace.test.ts` — identical to the original except the import path changes from `'./useLangfuseTrace'` to `'./useLangfuseTrace'` (same relative path, no change needed since it's in the same folder):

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

- [ ] **Step 3: Delete the originals from the Gemini folder**

Delete these two files:
- `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.ts`
- `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.test.ts`

- [ ] **Step 4: Update the import in `useGeminiLiveSession.ts`**

In `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.ts`, find the line:
```ts
import { useLangfuseTrace } from './useLangfuseTrace'
```
Replace with:
```ts
import { useLangfuseTrace } from '@/lib/useLangfuseTrace'
```

- [ ] **Step 5: Update the mock path in `useGeminiLiveSession.test.ts`**

In `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.test.ts`, find:
```ts
jest.mock('./useLangfuseTrace', () => ({
```
Replace with:
```ts
jest.mock('@/lib/useLangfuseTrace', () => ({
```

- [ ] **Step 6: Run the full test suite to confirm nothing broke**

```bash
npx jest --passWithNoTests
```

Expected: all existing tests pass (no failures).

- [ ] **Step 7: Commit**

```bash
git add src/lib/useLangfuseTrace.ts src/lib/useLangfuseTrace.test.ts src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.ts src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.test.ts
git rm src/components/GeminiLiveVoiceAgent/useLangfuseTrace.ts src/components/GeminiLiveVoiceAgent/useLangfuseTrace.test.ts
git commit -m "refactor: move useLangfuseTrace to src/lib for shared use"
```

---

## Task 2: Write failing tests for `useVoiceSession` Langfuse integration

**Files:**
- Create: `src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.test.ts`

- [ ] **Step 1: Create `useVoiceSession.test.ts` with two failing tests**

Create `src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.test.ts`:

```ts
import { renderHook, act, waitFor } from '@testing-library/react'
import { useVoiceSession } from './useVoiceSession'

const mockInitSession = jest.fn()
const mockLogUserInput = jest.fn()
const mockLogAssistantOutput = jest.fn()
const mockLogToolCall = jest.fn()

jest.mock('@/lib/useLangfuseTrace', () => ({
  useLangfuseTrace: () => ({
    initSession: mockInitSession,
    logUserInput: mockLogUserInput,
    logAssistantOutput: mockLogAssistantOutput,
    logToolCall: mockLogToolCall,
  }),
}))

const mockDcSend = jest.fn()
const mockDc: any = { send: mockDcSend, readyState: 'open', onmessage: null, onopen: null }
const mockPc: any = {
  ontrack: null,
  addTrack: jest.fn(),
  createDataChannel: jest.fn().mockReturnValue(mockDc),
  createOffer: jest.fn().mockResolvedValue({ sdp: 'offer-sdp' }),
  setLocalDescription: jest.fn().mockResolvedValue(undefined),
  setRemoteDescription: jest.fn().mockResolvedValue(undefined),
  getSenders: jest.fn().mockReturnValue([]),
  close: jest.fn(),
}

beforeAll(() => {
  Object.defineProperty(global.navigator, 'mediaDevices', {
    value: { getUserMedia: jest.fn().mockResolvedValue({ getTracks: () => [{ stop: jest.fn() }] }) },
    writable: true,
  })
  global.RTCPeerConnection = jest.fn().mockImplementation(() => mockPc) as any
})

beforeEach(() => {
  jest.clearAllMocks()
  global.fetch = jest.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ value: 'test-ephemeral-key' }) } as any)
    .mockResolvedValue({ ok: true, text: async () => 'answer-sdp' } as any)
})

const defaultProps = {
  onAddUserPlaceholder: jest.fn(),
  onAddUserMessage: jest.fn(),
  onAppendAssistantDelta: jest.fn(),
  onFinaliseAssistantMessage: jest.fn(),
  onClearTranscript: jest.fn(),
}

async function startSession(result: any) {
  await act(async () => { await result.current.startSession() })
  act(() => { if (mockDc.onopen) mockDc.onopen() })
}

describe('useVoiceSession — Langfuse integration', () => {
  it('calls initSession after startSession succeeds', async () => {
    const { result } = renderHook(() => useVoiceSession(defaultProps))
    await startSession(result)
    expect(mockInitSession).toHaveBeenCalledTimes(1)
  })

  it('calls logUserInput when input audio transcription completes', async () => {
    const { result } = renderHook(() => useVoiceSession(defaultProps))
    await startSession(result)

    act(() => {
      mockDc.onmessage({
        data: JSON.stringify({
          type: 'conversation.item.input_audio_transcription.completed',
          item_id: 'item-1',
          transcript: 'What plans do you have?',
        }),
      })
    })

    expect(mockLogUserInput).toHaveBeenCalledWith('What plans do you have?')
  })
})
```

- [ ] **Step 2: Run the tests to confirm they fail**

```bash
npx jest src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.test.ts --no-coverage
```

Expected: FAIL — `mockInitSession` and `mockLogUserInput` assertions fail because the hook doesn't call them yet.

---

## Task 3: Wire `useLangfuseTrace` into `useVoiceSession.ts`

**Files:**
- Modify: `src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.ts`

- [ ] **Step 1: Add import and `assistantTextRef` to `useVoiceSession.ts`**

At the top of `src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.ts`, add the import after existing imports:

```ts
import { useLangfuseTrace } from '@/lib/useLangfuseTrace'
```

Inside `useVoiceSession`, add a ref for accumulating assistant text. Add this after the existing `audioRef` ref:

```ts
const assistantTextRef = useRef<string>('')
```

Also call the hook at the top of the function body (after the `useState` calls):

```ts
const { initSession, logUserInput, logAssistantOutput, logToolCall } = useLangfuseTrace()
```

- [ ] **Step 2: Call `initSession` in `startSession`**

In `startSession`, after the line:
```ts
const ephemeralKey = sessionData.value
```
Add:
```ts
initSession()
```

- [ ] **Step 3: Wire `logToolCall` into `handleFunctionCall`**

In `handleFunctionCall`, after the line:
```ts
const result = await executeToolCall(call.name, args)
```
Add:
```ts
logToolCall(call.name, args, result)
```

- [ ] **Step 4: Wire `logUserInput`, `logAssistantOutput`, and accumulation into `handleDataChannelMessage`**

In the `switch` statement inside `handleDataChannelMessage`, make the following changes:

Add `logUserInput` to the `conversation.item.input_audio_transcription.completed` case:
```ts
case 'conversation.item.input_audio_transcription.completed':
  onAddUserMessage(msg.item_id as string, msg.transcript as string)
  logUserInput(msg.transcript as string)
  break
```

Add accumulation to the `response.output_audio_transcript.delta` case:
```ts
case 'response.output_audio_transcript.delta':
  onAppendAssistantDelta(msg.item_id as string, msg.delta as string)
  assistantTextRef.current += msg.delta as string
  break
```

Add `logAssistantOutput` and ref reset to the `response.output_audio_transcript.done` case:
```ts
case 'response.output_audio_transcript.done':
  onFinaliseAssistantMessage(msg.item_id as string)
  logAssistantOutput(assistantTextRef.current)
  assistantTextRef.current = ''
  break
```

- [ ] **Step 5: Wire `logUserInput` into `sendTextMessage`**

In `sendTextMessage`, after the line:
```ts
onAddUserMessage(id, text)
```
Add:
```ts
logUserInput(text)
```

- [ ] **Step 6: Reset `assistantTextRef` in `endSession`**

In `endSession`, after:
```ts
setError(null)
```
Add:
```ts
assistantTextRef.current = ''
```

- [ ] **Step 7: Update dependency arrays**

`logToolCall` is now used inside `handleFunctionCall` — add it to its `useCallback` deps:
```ts
  }, [logToolCall])
```

`logUserInput` and `logAssistantOutput` are used inside `handleDataChannelMessage` — add them to its deps:
```ts
  }, [onAddUserPlaceholder, onAddUserMessage, onAppendAssistantDelta, onFinaliseAssistantMessage, handleFunctionCall, logUserInput, logAssistantOutput])
```

`logUserInput` is used inside `sendTextMessage` — add it to its deps:
```ts
  }, [onAddUserMessage, logUserInput])
```

- [ ] **Step 8: Run the new tests to confirm they pass**

```bash
npx jest src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.test.ts --no-coverage
```

Expected: PASS — both `initSession` and `logUserInput` assertions pass.

- [ ] **Step 9: Run the full test suite**

```bash
npx jest --passWithNoTests
```

Expected: all tests pass with no regressions.

- [ ] **Step 10: Commit**

```bash
git add src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.ts src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.test.ts
git commit -m "feat: add Langfuse observability to OpenAIRealTimeVoiceAgent"
```

---

## Task 4: Update changelog and README

**Files:**
- Modify: `changelog.md`
- Modify: `README.md`

- [ ] **Step 1: Add changelog entry**

In `changelog.md`, under the `23-APR-2026` date header (create it if it doesn't exist), add:

```
23-APR-2026
- Added Langfuse observability to OpenAIRealTimeVoiceAgent — moved useLangfuseTrace to src/lib/ for shared use, wired initSession/logUserInput/logAssistantOutput/logToolCall into useVoiceSession; all tests pass.
```

- [ ] **Step 2: Update README Langfuse section**

In `README.md`, find the `## Langfuse Observability` section. Update the "What is traced" table to show both agents are covered:

Find the line that says the table applies to the Gemini agent (or add a note under the table):
```md
Both `GeminiLiveVoiceAgent` and `OpenAIRealTimeVoiceAgent` are instrumented. The same `/api/langfuse/trace` route and `useLangfuseTrace` hook (at `src/lib/useLangfuseTrace.ts`) serve both agents.
```

- [ ] **Step 3: Commit**

```bash
git add changelog.md README.md
git commit -m "docs: update changelog and README for OpenAI Langfuse integration"
```

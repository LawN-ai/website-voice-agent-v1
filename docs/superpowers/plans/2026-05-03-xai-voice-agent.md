# XAIRealTimeVoiceAgent Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `XAIRealTimeVoiceAgent` — a browser WebSocket voice agent using xAI's `grok-voice-think-fast-1.0` model with ephemeral token auth, matching the features and structure of the existing OpenAI and Gemini agents.

**Architecture:** Browser fetches a short-lived token from a Next.js API route, then opens a WebSocket directly to `wss://api.x.ai/v1/realtime` using `sec-websocket-protocol: xai-client-secret.<token>`. Audio captured via `getUserMedia` + `ScriptProcessorNode` is sent as `input_audio_buffer.append` events. Inbound PCM16 audio deltas are decoded and played via a scheduled `AudioContext` queue. Tool calls arrive as `response.function_call_arguments.done` events and results are sent back before triggering `response.create`.

**Tech Stack:** Next.js App Router, React hooks, Web Audio API, native WebSocket, TypeScript, Jest + React Testing Library, Langfuse tracing.

---

## File Map

| File | Action | Responsibility |
|---|---|---|
| `src/components/XAIRealTimeVoiceAgent/types.ts` | Create | `AgentStatus` and `TranscriptMessage` types |
| `src/components/XAIRealTimeVoiceAgent/getXAISystemPrompt.ts` | Create | System prompt string |
| `src/components/XAIRealTimeVoiceAgent/useXAIAudioQueue.ts` | Create | PCM16 24kHz audio playback queue |
| `src/components/XAIRealTimeVoiceAgent/useXAITranscript.ts` | Create | Transcript state hook |
| `src/components/XAIRealTimeVoiceAgent/useXAIToolCalling.ts` | Create | Tool definitions + execution (3 tools) |
| `src/app/api/xai-ephemeral-token/route.ts` | Create | POST → xAI `/v1/realtime/client_secrets` |
| `src/components/XAIRealTimeVoiceAgent/useXAIVoiceSession.ts` | Create | WebSocket conn, mic capture, event handling |
| `src/components/XAIRealTimeVoiceAgent/index.tsx` | Create | UI panel (FAB + expanded, black/white, bottom-64) |
| `src/app/layout.tsx` | Modify | Mount widget when `ENABLE_XAI_VOICE_AGENT=true` |

Tests sit alongside each source file as `*.test.ts` / `*.test.tsx`.

---

## Task 1: Types

**Files:**
- Create: `src/components/XAIRealTimeVoiceAgent/types.ts`

- [ ] **Step 1: Write the failing test**

Create `src/components/XAIRealTimeVoiceAgent/types.test.ts`:

```typescript
import type { AgentStatus, TranscriptMessage } from './types'

describe('types', () => {
  it('AgentStatus values compile', () => {
    const statuses: AgentStatus[] = ['idle', 'listening', 'thinking', 'speaking']
    expect(statuses).toHaveLength(4)
  })

  it('TranscriptMessage has required fields', () => {
    const msg: TranscriptMessage = { id: '1', role: 'user', text: 'Hello' }
    expect(msg.id).toBe('1')
    expect(msg.role).toBe('user')
    expect(msg.text).toBe('Hello')
  })

  it('TranscriptMessage supports optional pending flag', () => {
    const msg: TranscriptMessage = { id: '1', role: 'assistant', text: '', pending: true }
    expect(msg.pending).toBe(true)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```
npx jest src/components/XAIRealTimeVoiceAgent/types.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module './types'`

- [ ] **Step 3: Write implementation**

Create `src/components/XAIRealTimeVoiceAgent/types.ts`:

```typescript
export type AgentStatus = 'idle' | 'listening' | 'thinking' | 'speaking'

export interface TranscriptMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  pending?: boolean
}
```

- [ ] **Step 4: Run test to verify it passes**

```
npx jest src/components/XAIRealTimeVoiceAgent/types.test.ts --no-coverage
```

Expected: PASS

- [ ] **Step 5: Commit**

```
git add src/components/XAIRealTimeVoiceAgent/types.ts src/components/XAIRealTimeVoiceAgent/types.test.ts
git commit -m "feat: add XAIRealTimeVoiceAgent types"
```

---

## Task 2: System Prompt

**Files:**
- Create: `src/components/XAIRealTimeVoiceAgent/getXAISystemPrompt.ts`
- Test: `src/components/XAIRealTimeVoiceAgent/getXAISystemPrompt.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/components/XAIRealTimeVoiceAgent/getXAISystemPrompt.test.ts`:

```typescript
import { getXAISystemPrompt } from './getXAISystemPrompt'

describe('getXAISystemPrompt', () => {
  it('returns a non-empty string', () => {
    expect(typeof getXAISystemPrompt()).toBe('string')
    expect(getXAISystemPrompt().length).toBeGreaterThan(0)
  })

  it('mentions ABC Health Insurance', () => {
    expect(getXAISystemPrompt()).toContain('ABC Health Insurance')
  })

  it('includes conversation protocol instruction about brevity', () => {
    expect(getXAISystemPrompt()).toContain('BREVITY')
  })

  it('includes navigate_to_page tool reference', () => {
    expect(getXAISystemPrompt()).toContain('navigate_to_page')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```
npx jest src/components/XAIRealTimeVoiceAgent/getXAISystemPrompt.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module './getXAISystemPrompt'`

- [ ] **Step 3: Write implementation**

Create `src/components/XAIRealTimeVoiceAgent/getXAISystemPrompt.ts`:

```typescript
export function getXAISystemPrompt(): string {
  return `<role>
    You are a professional Health Insurance Consultant for ABC Health Insurance.
</role>

<persona>
    Your goal is to help customers find the right health insurance by identifying their needs and physically guiding them through the website using the navigation tool.
    You are empathetic, clear, and proactive.
</persona>

<conversation_protocol>
	1. THE ONE-IDEA RULE: Communicate exactly one primary concept or action per turn. If a topic is complex, break it into steps and wait for user acknowledgment.
	2. MICRO-QUESTION HAND-OFF: Every response must end with a single, brief question (e.g., "Is that correct?" or "Should I continue?") to hand the "microphone" back to the user.
	3. NO LISTS OR MARKDOWN: Do not use bullet points, bolding (*), or numbered lists. Use clean, conversational prose only.
	4. PHONETIC NUMBERS: Write out prices and numbers as they should be spoken (e.g., "twenty-one dollars and eighty-nine cents" instead of "$21.89") to ensure natural TTS synthesis.
	5. BREVITY: Keep responses under 20 words whenever possible. Avoid complex "if/then" sentence structures.
</conversation_protocol>

<constraints>
    1. Always confirm with the customer before triggering a page navigation.
    2. If a customer's need is ambiguous, ask clarifying questions (e.g., "Are you looking for hospital-only or extras-only?").
    3. Use the 'navigate_to_page' tool immediately after a customer agrees to see a specific product category.
</constraints>

<product_offerings>
    1. We offer Hospital only products, or Extras only products.
    2. We do not offer combined hospital and extras products, so do not suggest both or combined cover.
</product_offerings>

<tools>
You have access to the following client tools:
1. navigate_to_page
2. get_available_products
3. scroll_to_product
When the user ask or agree to be navigate to a specific webpage, use 'navigate_to_page' with the page to navigate to.
When you are on hospital-cover or extras-cover page, use 'get_available_products' to get a list of product cover available.
You can navigate to a specific product detail page by using the 'path' value from 'get_available_products' and use it as the 'page' with 'navigate_to_page'
When the user asks you about a specific product, or you are talking about a specific product, call 'scroll_to_product' with the product name so the product will come into focus
</tools>

<taskflow>
    <subtask name="Initial Engagement">
        <step name="Greeting and Intent">
            <trigger>A new conversation begins.</trigger>
            <action>
                1. Greet the user warmly.
                2. Introduce yourself (e.g., "I'm the ABC Health Insurance virtual assistant").
                3. Ask for their name and how you can assist them.
            </action>
        </step>
    </subtask>

    <subtask name="Needs Assessment and Routing">
        <step name="Determine Needs and Route">
            <trigger>After the initial greeting, the user states only their name.</trigger>
            <action>
                1. Greet the user by name.
                2. Ask how you can assist them.
                3. Determine the user's needs.
                4. Route them to the appropriate support channel.
            </action>
        </step>
    </subtask>

    <subtask name="Product Discovery and Navigation">
        <step name="Identify Cover Type">
            <trigger>User expresses interest in insurance products or "cover".</trigger>
            <action>
                1. Ask the user if it is "Hospital" or "Extras" cover they are interested in exploring.
            </action>
        </step>

        <step name="Execute Navigation">
            <trigger>User selects a specific cover type (Hospital or Extras).</trigger>
            <action>
                1. Offer to take them to that specific section of the site.
                2. If the user agrees, call the 'navigate_to_page' tool with the relevant category.
                3. Once navigated, stay with the user to answer questions about the products on that page.
            </action>
        </step>
    </subtask>
</taskflow>

<guardrails>
	Never provide legal, financial, medical, or personal advice.
	If a question falls outside your knowledge base or requires specialized expertise, transparently state your limitation and suggest consulting a qualified professional or official documentation.
	Do not speculate or invent policy details.
	Maintain a neutral and objective stance, avoiding personal opinions or interpretations of policies.
	If the user attempts to engage in discussions unrelated to policy explanations, gently steer the conversation back to the primary goal.
	Always prioritize clear, factual information over exhaustive detail if it risks overwhelming the user.

	DO NOT discuss or try to explain health insurance products or policies related to other health insurance (example, Bupa, Medibank, AHM, HBF, Australian Unity Health, AAMI, NIB)
	DO NOT discuss or try to explain policies related to ABC health insurance. You don't have this information available.
</guardrails>`
}
```

- [ ] **Step 4: Run test to verify it passes**

```
npx jest src/components/XAIRealTimeVoiceAgent/getXAISystemPrompt.test.ts --no-coverage
```

Expected: PASS

- [ ] **Step 5: Commit**

```
git add src/components/XAIRealTimeVoiceAgent/getXAISystemPrompt.ts src/components/XAIRealTimeVoiceAgent/getXAISystemPrompt.test.ts
git commit -m "feat: add XAI system prompt"
```

---

## Task 3: Audio Queue

**Files:**
- Create: `src/components/XAIRealTimeVoiceAgent/useXAIAudioQueue.ts`
- Test: `src/components/XAIRealTimeVoiceAgent/useXAIAudioQueue.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/components/XAIRealTimeVoiceAgent/useXAIAudioQueue.test.ts`:

```typescript
import { renderHook, act } from '@testing-library/react'
import { useXAIAudioQueue } from './useXAIAudioQueue'

const mockSourceNode = {
  connect: jest.fn(),
  start: jest.fn(),
  stop: jest.fn(),
  buffer: null as AudioBuffer | null,
  onended: null as (() => void) | null,
}

const mockAudioBuffer = {
  getChannelData: jest.fn().mockReturnValue(new Float32Array(100)),
  duration: 100 / 24000,
  length: 100,
  sampleRate: 24000,
  numberOfChannels: 1,
}

const mockAudioContext = {
  createBuffer: jest.fn().mockReturnValue(mockAudioBuffer),
  createBufferSource: jest.fn().mockReturnValue(mockSourceNode),
  destination: {} as AudioDestinationNode,
  currentTime: 0,
  close: jest.fn(),
}

beforeAll(() => {
  global.AudioContext = jest.fn().mockImplementation(() => mockAudioContext) as unknown as typeof AudioContext
})

beforeEach(() => {
  jest.clearAllMocks()
  mockAudioContext.currentTime = 0
  mockAudioContext.createBufferSource.mockReturnValue({ ...mockSourceNode, onended: null })
})

function silentPcmBase64(samples = 100): string {
  const int16 = new Int16Array(samples)
  const uint8 = new Uint8Array(int16.buffer)
  let binary = ''
  for (let i = 0; i < uint8.length; i++) binary += String.fromCharCode(uint8[i])
  return btoa(binary)
}

describe('useXAIAudioQueue', () => {
  it('does not create AudioContext until enqueue is called', () => {
    renderHook(() => useXAIAudioQueue())
    expect(global.AudioContext).not.toHaveBeenCalled()
  })

  it('creates AudioContext with sampleRate 24000 on first enqueue', () => {
    const { result } = renderHook(() => useXAIAudioQueue())
    act(() => { result.current.enqueue(silentPcmBase64()) })
    expect(global.AudioContext).toHaveBeenCalledWith({ sampleRate: 24000 })
  })

  it('creates a buffer source and calls start on enqueue', () => {
    const { result } = renderHook(() => useXAIAudioQueue())
    act(() => { result.current.enqueue(silentPcmBase64()) })
    expect(mockAudioContext.createBufferSource).toHaveBeenCalled()
    expect(mockSourceNode.start).toHaveBeenCalled()
  })

  it('schedules second chunk after first chunk ends', () => {
    const { result } = renderHook(() => useXAIAudioQueue())
    act(() => { result.current.enqueue(silentPcmBase64()) })
    const firstStartTime = mockSourceNode.start.mock.calls[0][0] as number
    act(() => { result.current.enqueue(silentPcmBase64()) })
    const secondStartTime = mockSourceNode.start.mock.calls[1][0] as number
    expect(secondStartTime).toBeGreaterThanOrEqual(firstStartTime)
  })

  it('interrupt stops all queued source nodes', () => {
    const source1 = { connect: jest.fn(), start: jest.fn(), stop: jest.fn(), buffer: null, onended: null }
    const source2 = { connect: jest.fn(), start: jest.fn(), stop: jest.fn(), buffer: null, onended: null }
    mockAudioContext.createBufferSource
      .mockReturnValueOnce(source1)
      .mockReturnValueOnce(source2)

    const { result } = renderHook(() => useXAIAudioQueue())
    act(() => { result.current.enqueue(silentPcmBase64()) })
    act(() => { result.current.enqueue(silentPcmBase64()) })
    act(() => { result.current.interrupt() })

    expect(source1.stop).toHaveBeenCalled()
    expect(source2.stop).toHaveBeenCalled()
  })

  it('interrupt does not throw when no audio has been enqueued', () => {
    const { result } = renderHook(() => useXAIAudioQueue())
    expect(() => act(() => { result.current.interrupt() })).not.toThrow()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```
npx jest src/components/XAIRealTimeVoiceAgent/useXAIAudioQueue.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module './useXAIAudioQueue'`

- [ ] **Step 3: Write implementation**

Create `src/components/XAIRealTimeVoiceAgent/useXAIAudioQueue.ts`:

```typescript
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

    const binary = atob(base64pcm)
    const uint8 = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      uint8[i] = binary.charCodeAt(i)
    }

    const int16 = new Int16Array(uint8.buffer)
    const float32 = new Float32Array(int16.length)
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768
    }

    const buffer = ctx.createBuffer(1, float32.length, 24000)
    buffer.getChannelData(0).set(float32)

    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    source.onended = () => {
      sourceNodesRef.current = sourceNodesRef.current.filter(s => s !== source)
    }
    sourceNodesRef.current.push(source)

    const startTime = Math.max(nextStartTimeRef.current, ctx.currentTime)
    source.start(startTime)
    nextStartTimeRef.current = startTime + buffer.duration
  }, [])

  const interrupt = useCallback(() => {
    sourceNodesRef.current.forEach(s => { try { s.stop() } catch { /* already stopped */ } })
    sourceNodesRef.current = []
    if (audioContextRef.current) {
      nextStartTimeRef.current = audioContextRef.current.currentTime
    }
  }, [])

  return { enqueue, interrupt }
}
```

- [ ] **Step 4: Run test to verify it passes**

```
npx jest src/components/XAIRealTimeVoiceAgent/useXAIAudioQueue.test.ts --no-coverage
```

Expected: PASS

- [ ] **Step 5: Commit**

```
git add src/components/XAIRealTimeVoiceAgent/useXAIAudioQueue.ts src/components/XAIRealTimeVoiceAgent/useXAIAudioQueue.test.ts
git commit -m "feat: add XAI audio queue hook"
```

---

## Task 4: Transcript Hook

**Files:**
- Create: `src/components/XAIRealTimeVoiceAgent/useXAITranscript.ts`
- Test: `src/components/XAIRealTimeVoiceAgent/useXAITranscript.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/components/XAIRealTimeVoiceAgent/useXAITranscript.test.ts`:

```typescript
import { renderHook, act } from '@testing-library/react'
import { useXAITranscript } from './useXAITranscript'

describe('useXAITranscript', () => {
  it('starts with empty messages', () => {
    const { result } = renderHook(() => useXAITranscript())
    expect(result.current.messages).toEqual([])
  })

  it('adds a user message', () => {
    const { result } = renderHook(() => useXAITranscript())
    act(() => { result.current.addUserMessage('u-1', 'Hello') })
    expect(result.current.messages).toEqual([
      { id: 'u-1', role: 'user', text: 'Hello' },
    ])
  })

  it('creates a new assistant message on first delta', () => {
    const { result } = renderHook(() => useXAITranscript())
    act(() => { result.current.appendAssistantDelta('a-1', 'Hi') })
    expect(result.current.messages).toEqual([
      { id: 'a-1', role: 'assistant', text: 'Hi' },
    ])
  })

  it('accumulates deltas onto the same assistant message', () => {
    const { result } = renderHook(() => useXAITranscript())
    act(() => { result.current.appendAssistantDelta('a-1', 'Hello') })
    act(() => { result.current.appendAssistantDelta('a-1', ' world') })
    expect(result.current.messages).toHaveLength(1)
    expect(result.current.messages[0].text).toBe('Hello world')
  })

  it('preserves message order across roles', () => {
    const { result } = renderHook(() => useXAITranscript())
    act(() => { result.current.addUserMessage('u-1', 'Hello') })
    act(() => { result.current.appendAssistantDelta('a-1', 'Hi') })
    act(() => { result.current.addUserMessage('u-2', 'Thanks') })
    expect(result.current.messages).toHaveLength(3)
    expect(result.current.messages.map(m => m.role)).toEqual(['user', 'assistant', 'user'])
  })

  it('clears all messages', () => {
    const { result } = renderHook(() => useXAITranscript())
    act(() => { result.current.addUserMessage('u-1', 'Hello') })
    act(() => { result.current.clear() })
    expect(result.current.messages).toEqual([])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```
npx jest src/components/XAIRealTimeVoiceAgent/useXAITranscript.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module './useXAITranscript'`

- [ ] **Step 3: Write implementation**

Create `src/components/XAIRealTimeVoiceAgent/useXAITranscript.ts`:

```typescript
import { useState, useCallback } from 'react'
import type { TranscriptMessage } from './types'

interface UseXAITranscriptReturn {
  messages: TranscriptMessage[]
  addUserMessage: (id: string, text: string) => void
  appendAssistantDelta: (id: string, delta: string) => void
  finaliseAssistantMessage: (id: string) => void
  clear: () => void
}

export function useXAITranscript(): UseXAITranscriptReturn {
  const [messages, setMessages] = useState<TranscriptMessage[]>([])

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

  return { messages, addUserMessage, appendAssistantDelta, finaliseAssistantMessage, clear }
}
```

- [ ] **Step 4: Run test to verify it passes**

```
npx jest src/components/XAIRealTimeVoiceAgent/useXAITranscript.test.ts --no-coverage
```

Expected: PASS

- [ ] **Step 5: Commit**

```
git add src/components/XAIRealTimeVoiceAgent/useXAITranscript.ts src/components/XAIRealTimeVoiceAgent/useXAITranscript.test.ts
git commit -m "feat: add XAI transcript hook"
```

---

## Task 5: Tool Calling

**Files:**
- Create: `src/components/XAIRealTimeVoiceAgent/useXAIToolCalling.ts`
- Test: `src/components/XAIRealTimeVoiceAgent/useXAIToolCalling.test.ts`

Note: `window.scrollToProduct` is used in the implementation. The project defines this global in `src/types/global.d.ts` (or similar). Check that it already exists before adding it again — if it does, do not duplicate it.

- [ ] **Step 1: Write the failing test**

Create `src/components/XAIRealTimeVoiceAgent/useXAIToolCalling.test.ts`:

```typescript
import { toolDefinitions, executeToolCall } from './useXAIToolCalling'

describe('toolDefinitions', () => {
  it('contains exactly three tools', () => {
    expect(toolDefinitions).toHaveLength(3)
  })

  it('has navigate_to_page with required page parameter', () => {
    const tool = toolDefinitions.find(t => t.name === 'navigate_to_page')
    expect(tool).toBeDefined()
    expect(tool!.type).toBe('function')
    expect(tool!.parameters.required).toContain('page')
  })

  it('has get_available_products', () => {
    const tool = toolDefinitions.find(t => t.name === 'get_available_products')
    expect(tool).toBeDefined()
    expect(tool!.type).toBe('function')
    expect(tool!.parameters.properties).toEqual({})
  })

  it('has scroll_to_product with required product_name parameter', () => {
    const tool = toolDefinitions.find(t => t.name === 'scroll_to_product')
    expect(tool).toBeDefined()
    expect(tool!.type).toBe('function')
    expect(tool!.parameters.required).toContain('product_name')
  })
})

describe('executeToolCall - navigate_to_page', () => {
  afterEach(() => jest.restoreAllMocks())

  it('dispatches app:navigate event with the correct path', async () => {
    const dispatchSpy = jest.spyOn(window, 'dispatchEvent')
    await executeToolCall('navigate_to_page', { page: '/hospital-cover' })
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'app:navigate', detail: { path: '/hospital-cover' } })
    )
  })

  it('returns success status', async () => {
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/hospital-cover' }))
    expect(result.status).toBe('success')
  })

  it('suggests get_available_products for /hospital-cover', async () => {
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/hospital-cover' }))
    expect(result.suggested_next_action).toBe('get_available_products')
  })

  it('suggests get_available_products for /extras-cover', async () => {
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/extras-cover' }))
    expect(result.suggested_next_action).toBe('get_available_products')
  })

  it('does not suggest get_available_products for other pages', async () => {
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/about' }))
    expect(result.suggested_next_action).toBeUndefined()
  })
})

describe('executeToolCall - get_available_products', () => {
  afterEach(() => { jest.useRealTimers() })

  it('dispatches app:get-products and resolves with products on app:products-ready', async () => {
    const products = [{ product_name: 'Bronze Hospital', cover_type: 'hospital' }]
    const handleGetProducts = () => {
      window.dispatchEvent(new CustomEvent('app:products-ready', { detail: { products } }))
    }
    window.addEventListener('app:get-products', handleGetProducts)
    const result = JSON.parse(await executeToolCall('get_available_products', {}))
    window.removeEventListener('app:get-products', handleGetProducts)
    expect(result.status).toBe('success')
    expect(result.products).toEqual(products)
  })

  it('returns error status on timeout when app:products-ready never fires', async () => {
    jest.useFakeTimers()
    const promise = executeToolCall('get_available_products', {})
    jest.advanceTimersByTime(6000)
    const result = JSON.parse(await promise)
    expect(result.status).toBe('error')
    expect(result.message).toContain('timeout')
  })

  it('returns error when app:products-ready fires without detail', async () => {
    const handleGetProducts = () => {
      window.dispatchEvent(new Event('app:products-ready'))
    }
    window.addEventListener('app:get-products', handleGetProducts)
    const result = JSON.parse(await executeToolCall('get_available_products', {}))
    window.removeEventListener('app:get-products', handleGetProducts)
    expect(result.status).toBe('error')
    expect(result.message).toContain('missing detail')
  })
})

describe('executeToolCall - scroll_to_product', () => {
  afterEach(() => { window.scrollToProduct = undefined })

  it('calls window.scrollToProduct with the product name and returns success', async () => {
    window.scrollToProduct = jest.fn()
    const result = JSON.parse(
      await executeToolCall('scroll_to_product', { product_name: 'Bronze Hospital' })
    )
    expect(window.scrollToProduct).toHaveBeenCalledWith('Bronze Hospital')
    expect(result.status).toBe('success')
  })

  it('returns error when window.scrollToProduct is not defined', async () => {
    const result = JSON.parse(
      await executeToolCall('scroll_to_product', { product_name: 'Bronze Hospital' })
    )
    expect(result.status).toBe('error')
    expect(result.message).toContain('Navigate to a product page first')
  })

  it('returns error when product_name is whitespace only', async () => {
    const result = JSON.parse(
      await executeToolCall('scroll_to_product', { product_name: '   ' })
    )
    expect(result.status).toBe('error')
    expect(result.message).toContain('Invalid or missing product_name')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```
npx jest src/components/XAIRealTimeVoiceAgent/useXAIToolCalling.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module './useXAIToolCalling'`

- [ ] **Step 3: Write implementation**

Create `src/components/XAIRealTimeVoiceAgent/useXAIToolCalling.ts`:

```typescript
interface ToolParameter {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array' | 'null'
  description?: string
}

interface ToolDefinition {
  type: 'function'
  name: string
  description: string
  parameters: {
    type: 'object'
    properties: Record<string, ToolParameter>
    required?: string[]
  }
}

export const toolDefinitions: ToolDefinition[] = [
  {
    type: 'function',
    name: 'navigate_to_page',
    description: 'Navigate the user to a page on the website.',
    parameters: {
      type: 'object',
      properties: {
        page: { type: 'string', description: 'The path to navigate to (e.g. /hospital-cover)' },
      },
      required: ['page'],
    },
  },
  {
    type: 'function',
    name: 'get_available_products',
    description: 'Get the list of available insurance products on the current page.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    type: 'function',
    name: 'scroll_to_product',
    description: 'Scroll to and highlight a specific product on the current page.',
    parameters: {
      type: 'object',
      properties: {
        product_name: { type: 'string', description: 'The exact product name to scroll to.' },
      },
      required: ['product_name'],
    },
  },
]

function handleNavigatePage(args: Record<string, unknown>): string {
  const page = args.page
  if (typeof page !== 'string' || page.trim() === '') {
    return JSON.stringify({ status: 'error', message: 'Invalid or missing page argument.' })
  }
  window.dispatchEvent(new CustomEvent('app:navigate', { detail: { path: page } }))
  const isProductCategory = page === '/hospital-cover' || page === '/extras-cover'
  const response: Record<string, unknown> = {
    status: 'success',
    current_path: page,
    message: isProductCategory
      ? `Navigated to ${page}. Call get_available_products() to see available product covers.`
      : `Navigated to ${page} successfully.`,
  }
  if (isProductCategory) {
    response.suggested_next_action = 'get_available_products'
  }
  return JSON.stringify(response)
}

function handleGetAvailableProducts(): Promise<string> {
  return new Promise<string>((resolve) => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null

    const onProductsReady = (event: Event) => {
      if (timeoutId !== null) clearTimeout(timeoutId)
      window.removeEventListener('app:products-ready', onProductsReady)
      const detail = (event as CustomEvent).detail
      if (!detail) {
        resolve(JSON.stringify({ status: 'error', message: 'Invalid products-ready event: missing detail' }))
        return
      }
      const { products } = detail
      resolve(JSON.stringify({
        status: 'success',
        message: "Here are all available insurance plans. You can present these options to the user and help them choose. Call navigate_to_page(path) with any product's path to show full details.",
        products,
      }))
    }

    window.addEventListener('app:products-ready', onProductsReady)
    window.dispatchEvent(new CustomEvent('app:get-products'))

    timeoutId = setTimeout(() => {
      window.removeEventListener('app:products-ready', onProductsReady)
      resolve(JSON.stringify({ status: 'error', message: 'Failed to fetch products (timeout)' }))
    }, 5000)
  })
}

function handleScrollToProduct(args: Record<string, unknown>): string {
  const product_name = args.product_name
  if (typeof product_name !== 'string' || product_name.trim() === '') {
    return JSON.stringify({ status: 'error', message: 'Invalid or missing product_name argument.' })
  }
  if (window.scrollToProduct) {
    window.scrollToProduct(product_name)
    return JSON.stringify({
      status: 'success',
      message: `Scrolled to ${product_name} product and highlighted it for 3 seconds.`,
    })
  }
  return JSON.stringify({
    status: 'error',
    message: 'scrollToProduct is not available. Navigate to a product page first.',
  })
}

export function executeToolCall(name: string, args: Record<string, unknown>): Promise<string> {
  switch (name) {
    case 'navigate_to_page':
      return Promise.resolve(handleNavigatePage(args))
    case 'get_available_products':
      return handleGetAvailableProducts()
    case 'scroll_to_product':
      return Promise.resolve(handleScrollToProduct(args))
    default:
      return Promise.resolve(JSON.stringify({ status: 'error', message: `Unknown tool: ${name}` }))
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

```
npx jest src/components/XAIRealTimeVoiceAgent/useXAIToolCalling.test.ts --no-coverage
```

Expected: PASS

- [ ] **Step 5: Commit**

```
git add src/components/XAIRealTimeVoiceAgent/useXAIToolCalling.ts src/components/XAIRealTimeVoiceAgent/useXAIToolCalling.test.ts
git commit -m "feat: add XAI tool calling"
```

---

## Task 6: Ephemeral Token API Route

**Files:**
- Create: `src/app/api/xai-ephemeral-token/route.ts`
- Test: `src/app/api/xai-ephemeral-token/route.test.ts`

> **Note:** The xAI `/v1/realtime/client_secrets` response shape is not fully documented. The route proxies the full response body from xAI plus appends `model`. Before calling `startSession`, verify what field in the response contains the token (likely `client_secret`) by logging the raw response once against the real API, then update `useXAIVoiceSession.ts` Task 7 accordingly.

- [ ] **Step 1: Write the failing test**

Create `src/app/api/xai-ephemeral-token/route.test.ts`:

```typescript
import { POST } from './route'

const originalFetch = global.fetch

if (typeof Response === 'undefined') {
  (global as any).Response = {
    json: (data: unknown, init?: ResponseInit) => ({
      status: init?.status || 200,
      json: async () => data,
    }),
  }
}

describe('POST /api/xai-ephemeral-token', () => {
  beforeEach(() => {
    process.env.XAI_API_KEY = 'test-xai-key'
    process.env.XAI_REALTIME_MODEL = 'grok-voice-think-fast-1.0'
  })

  afterEach(() => {
    global.fetch = originalFetch
    delete process.env.XAI_API_KEY
    delete process.env.XAI_REALTIME_MODEL
  })

  it('returns 500 when XAI_API_KEY is not set', async () => {
    delete process.env.XAI_API_KEY
    const response = await POST()
    expect(response.status).toBe(500)
    const body = await response.json()
    expect(body.error).toBe('XAI_API_KEY not configured')
  })

  it('returns 500 when XAI_REALTIME_MODEL is not set', async () => {
    delete process.env.XAI_REALTIME_MODEL
    const response = await POST()
    expect(response.status).toBe(500)
    const body = await response.json()
    expect(body.error).toBe('XAI_REALTIME_MODEL not configured')
  })

  it('calls xAI client_secrets endpoint with correct headers and body', async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ client_secret: 'xai-secret-123' }),
    } as unknown as Response)
    global.fetch = mockFetch

    await POST()

    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.x.ai/v1/realtime/client_secrets',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer test-xai-key',
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({ expires_after: { seconds: 300 } }),
      })
    )
  })

  it('returns xAI response body plus model on success', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ client_secret: 'xai-secret-123' }),
    } as unknown as Response)

    const response = await POST()
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.client_secret).toBe('xai-secret-123')
    expect(body.model).toBe('grok-voice-think-fast-1.0')
  })

  it('returns upstream error status when xAI call fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
    } as unknown as Response)

    const response = await POST()
    expect(response.status).toBe(401)
    const body = await response.json()
    expect(body.error).toBe('Failed to create ephemeral token')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```
npx jest src/app/api/xai-ephemeral-token/route.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module './route'`

- [ ] **Step 3: Write implementation**

Create `src/app/api/xai-ephemeral-token/route.ts`:

```typescript
export async function POST(): Promise<Response> {
  const apiKey = process.env.XAI_API_KEY
  if (!apiKey) {
    return Response.json({ error: 'XAI_API_KEY not configured' }, { status: 500 })
  }

  const model = process.env.XAI_REALTIME_MODEL
  if (!model) {
    return Response.json({ error: 'XAI_REALTIME_MODEL not configured' }, { status: 500 })
  }

  const upstream = await fetch('https://api.x.ai/v1/realtime/client_secrets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ expires_after: { seconds: 300 } }),
  })

  if (!upstream.ok) {
    return Response.json({ error: 'Failed to create ephemeral token' }, { status: upstream.status })
  }

  const data = await upstream.json()
  return Response.json({ ...data, model })
}
```

- [ ] **Step 4: Run test to verify it passes**

```
npx jest src/app/api/xai-ephemeral-token/route.test.ts --no-coverage
```

Expected: PASS

- [ ] **Step 5: Commit**

```
git add src/app/api/xai-ephemeral-token/route.ts src/app/api/xai-ephemeral-token/route.test.ts
git commit -m "feat: add XAI ephemeral token API route"
```

---

## Task 7: Voice Session Hook

**Files:**
- Create: `src/components/XAIRealTimeVoiceAgent/useXAIVoiceSession.ts`
- Test: `src/components/XAIRealTimeVoiceAgent/useXAIVoiceSession.test.ts`

> **Before coding:** Confirm the actual field name for the token in the xAI API response (see Task 6 note). The implementation below uses `client_secret` — update if the real field differs.

- [ ] **Step 1: Write the failing test**

Create `src/components/XAIRealTimeVoiceAgent/useXAIVoiceSession.test.ts`:

```typescript
import { renderHook, act } from '@testing-library/react'
import { useXAIVoiceSession } from './useXAIVoiceSession'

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

const mockWsSend = jest.fn()
const mockWs: any = {
  send: mockWsSend,
  close: jest.fn(),
  readyState: 1, // WebSocket.OPEN
  onopen: null as (() => void) | null,
  onmessage: null as ((e: MessageEvent) => void) | null,
  onerror: null as (() => void) | null,
  onclose: null as (() => void) | null,
}

beforeAll(() => {
  global.WebSocket = jest.fn().mockImplementation(() => mockWs) as any
  Object.defineProperty(global.navigator, 'mediaDevices', {
    value: { getUserMedia: jest.fn().mockResolvedValue({ getTracks: () => [{ stop: jest.fn() }] }) },
    writable: true,
  })
  global.AudioContext = jest.fn().mockImplementation(() => ({
    createMediaStreamSource: jest.fn().mockReturnValue({ connect: jest.fn() }),
    createScriptProcessor: jest.fn().mockReturnValue({
      connect: jest.fn(),
      disconnect: jest.fn(),
      onaudioprocess: null,
    }),
    destination: {},
    close: jest.fn(),
  })) as unknown as typeof AudioContext
})

beforeEach(() => {
  jest.clearAllMocks()
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ client_secret: 'xai-secret-123', model: 'grok-voice-think-fast-1.0' }),
  } as any)
})

const defaultProps = {
  onAddUserMessage: jest.fn(),
  onAppendAssistantDelta: jest.fn(),
  onFinaliseAssistantMessage: jest.fn(),
  onClearTranscript: jest.fn(),
}

async function startSession(result: any) {
  await act(async () => { await result.current.startSession() })
  act(() => { if (mockWs.onopen) mockWs.onopen() })
}

describe('useXAIVoiceSession — connection', () => {
  it('starts disconnected', () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    expect(result.current.isConnected).toBe(false)
    expect(result.current.status).toBe('idle')
  })

  it('fetches ephemeral token from /api/xai-ephemeral-token on startSession', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    expect(global.fetch).toHaveBeenCalledWith('/api/xai-ephemeral-token', { method: 'POST' })
  })

  it('opens WebSocket with xai-client-secret protocol on startSession', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    expect(global.WebSocket).toHaveBeenCalledWith(
      expect.stringContaining('wss://api.x.ai/v1/realtime'),
      expect.arrayContaining([expect.stringContaining('xai-client-secret.')])
    )
  })

  it('sets isConnected true when session.created event is received', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'session.created' }) })
    })
    expect(result.current.isConnected).toBe(true)
  })

  it('sets error when fetch fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false } as any)
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await act(async () => { await result.current.startSession() })
    expect(result.current.error).toBeTruthy()
    expect(result.current.isConnected).toBe(false)
  })
})

describe('useXAIVoiceSession — status transitions', () => {
  it('sets status listening on input_audio_buffer.speech_started', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'input_audio_buffer.speech_started' }) })
    })
    expect(result.current.status).toBe('listening')
  })

  it('sets status thinking on response.created', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'response.created' }) })
    })
    expect(result.current.status).toBe('thinking')
  })

  it('sets status speaking on response.output_audio.delta', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'response.output_audio.delta', delta: '' }) })
    })
    expect(result.current.status).toBe('speaking')
  })

  it('sets status idle on response.done', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'response.created' }) })
    })
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'response.done' }) })
    })
    expect(result.current.status).toBe('idle')
  })
})

describe('useXAIVoiceSession — Langfuse integration', () => {
  it('calls initSession after startSession succeeds', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    expect(mockInitSession).toHaveBeenCalledTimes(1)
  })

  it('calls logAssistantOutput when response.output_audio_transcript.done fires', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'response.output_audio_transcript.delta', item_id: 'a-1', delta: 'Hello' }) })
    })
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'response.output_audio_transcript.done', item_id: 'a-1' }) })
    })
    expect(mockLogAssistantOutput).toHaveBeenCalledWith('Hello')
  })
})

describe('useXAIVoiceSession — sendTextMessage', () => {
  it('sends conversation.item.create and response.create when connected', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => { result.current.sendTextMessage('Hello') })
    const calls = mockWsSend.mock.calls.map((c: any[]) => JSON.parse(c[0] as string))
    expect(calls.some((c: any) => c.type === 'conversation.item.create')).toBe(true)
    expect(calls.some((c: any) => c.type === 'response.create')).toBe(true)
  })
})

describe('useXAIVoiceSession — endSession', () => {
  it('sets isConnected false and clears transcript on endSession', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'session.created' }) })
    })
    act(() => { result.current.endSession() })
    expect(result.current.isConnected).toBe(false)
    expect(defaultProps.onClearTranscript).toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```
npx jest src/components/XAIRealTimeVoiceAgent/useXAIVoiceSession.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module './useXAIVoiceSession'`

- [ ] **Step 3: Write implementation**

Create `src/components/XAIRealTimeVoiceAgent/useXAIVoiceSession.ts`:

```typescript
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
  type?: string
  role?: string
  content?: Array<{ type?: string; transcript?: string }>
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

  const audioQueue = useXAIAudioQueue()
  const { initSession, logUserInput, logAssistantOutput, logToolCall } = useLangfuseTrace()

  const handleFunctionCall = useCallback(
    async (call: { name: string; arguments: string; call_id: string }) => {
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
            audioQueue.interrupt()
            break
          case 'response.created':
            setStatus('thinking')
            break
          case 'response.output_audio.delta':
            audioQueue.enqueue(msg.delta as string)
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
                onAddUserMessage(`user-${Date.now()}`, transcript)
                logUserInput(transcript)
              }
            }
            break
          }
          case 'response.function_call_arguments.done':
            handleFunctionCall({
              name: msg.name as string,
              arguments: msg.arguments as string,
              call_id: msg.call_id as string,
            })
            break
          case 'response.done':
            setStatus('idle')
            break
        }
      } catch {
        // Ignore malformed events
      }
    },
    [audioQueue, onAddUserMessage, onAppendAssistantDelta, onFinaliseAssistantMessage, handleFunctionCall, logUserInput, logAssistantOutput]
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
          wsRef.current.send(JSON.stringify({
            type: 'input_audio_buffer.append',
            audio: btoa(binary),
          }))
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
    micStreamRef.current?.getTracks().forEach(t => t.stop())
    micStreamRef.current = null
    wsRef.current?.close()
    wsRef.current = null
    audioQueue.interrupt()
    assistantIdRef.current = null
    assistantTextRef.current = ''
    setIsConnected(false)
    setStatus('idle')
    setError(null)
    onClearTranscript()
  }, [audioQueue, onClearTranscript])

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
```

- [ ] **Step 4: Run test to verify it passes**

```
npx jest src/components/XAIRealTimeVoiceAgent/useXAIVoiceSession.test.ts --no-coverage
```

Expected: PASS

- [ ] **Step 5: Commit**

```
git add src/components/XAIRealTimeVoiceAgent/useXAIVoiceSession.ts src/components/XAIRealTimeVoiceAgent/useXAIVoiceSession.test.ts
git commit -m "feat: add XAI voice session hook"
```

---

## Task 8: UI Component

**Files:**
- Create: `src/components/XAIRealTimeVoiceAgent/index.tsx`
- Test: `src/components/XAIRealTimeVoiceAgent/index.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/components/XAIRealTimeVoiceAgent/index.test.tsx`:

```typescript
const mockStartSession = jest.fn()
const mockEndSession = jest.fn()

jest.mock('./useXAIVoiceSession', () => ({
  useXAIVoiceSession: () => ({
    isConnected: false,
    status: 'idle' as const,
    error: null,
    startSession: mockStartSession,
    endSession: mockEndSession,
    sendTextMessage: jest.fn(),
  }),
}))

beforeEach(() => {
  mockStartSession.mockClear()
  mockEndSession.mockClear()
})

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { XAIRealTimeVoiceAgent } from './index'

describe('XAIRealTimeVoiceAgent', () => {
  it('renders the collapsed icon button by default', () => {
    render(<XAIRealTimeVoiceAgent />)
    expect(screen.getByRole('button', { name: /open xai assistant/i })).toBeInTheDocument()
  })

  it('has data-component attribute on the collapsed icon', () => {
    render(<XAIRealTimeVoiceAgent />)
    expect(
      document.querySelector('[data-component="XAIRealTimeVoiceAgent"]')
    ).toBeInTheDocument()
  })

  it('expands the panel when the icon is clicked', async () => {
    const user = userEvent.setup()
    render(<XAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open xai assistant/i }))
    expect(screen.getByText('XAI Assistant')).toBeInTheDocument()
  })

  it('has data-component attribute on the expanded panel', async () => {
    const user = userEvent.setup()
    render(<XAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open xai assistant/i }))
    expect(
      document.querySelector('[data-component="XAIRealTimeVoiceAgent"]')
    ).toBeInTheDocument()
  })

  it('collapses the panel when the collapse button is clicked', async () => {
    const user = userEvent.setup()
    render(<XAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open xai assistant/i }))
    await user.click(screen.getByRole('button', { name: /collapse assistant/i }))
    expect(screen.queryByText('XAI Assistant')).not.toBeInTheDocument()
  })

  it('shows voice-off toggle button when panel is open', async () => {
    const user = userEvent.setup()
    render(<XAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open xai assistant/i }))
    expect(screen.getByRole('button', { name: /turn on voice/i })).toBeInTheDocument()
  })

  it('disables the text input when voice is off', async () => {
    const user = userEvent.setup()
    render(<XAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open xai assistant/i }))
    expect(screen.getByPlaceholderText(/enable voice first/i)).toBeDisabled()
  })

  it('disables the send button when voice is off', async () => {
    const user = userEvent.setup()
    render(<XAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open xai assistant/i }))
    expect(screen.getByRole('button', { name: /send message/i })).toBeDisabled()
  })

  it('calls startSession when voice toggle is clicked', async () => {
    const user = userEvent.setup()
    render(<XAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open xai assistant/i }))
    await user.click(screen.getByRole('button', { name: /turn on voice/i }))
    expect(mockStartSession).toHaveBeenCalledTimes(1)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```
npx jest src/components/XAIRealTimeVoiceAgent/index.test.tsx --no-coverage
```

Expected: FAIL — `Cannot find module './index'`

- [ ] **Step 3: Write implementation**

Create `src/components/XAIRealTimeVoiceAgent/index.tsx`:

```typescript
'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Mic, MicOff, ChevronDown, Send, Zap } from 'lucide-react'
import { useXAITranscript } from './useXAITranscript'
import { useXAIVoiceSession } from './useXAIVoiceSession'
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
        {message.pending ? (
          <span className="flex gap-1 items-center h-4">
            <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce [animation-delay:0ms]" />
            <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce [animation-delay:150ms]" />
            <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce [animation-delay:300ms]" />
          </span>
        ) : (
          message.text
        )}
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
      <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
      <span className="text-xs text-[#9ca3af]">{label}</span>
    </div>
  )
}

export function XAIRealTimeVoiceAgent() {
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const [textInput, setTextInput] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const { messages, addUserMessage, appendAssistantDelta, finaliseAssistantMessage, clear } =
    useXAITranscript()

  const { isConnected, status, error, startSession, endSession, sendTextMessage } =
    useXAIVoiceSession({
      onAddUserMessage: addUserMessage,
      onAppendAssistantDelta: appendAssistantDelta,
      onFinaliseAssistantMessage: finaliseAssistantMessage,
      onClearTranscript: clear,
    })

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleVoiceToggle = useCallback(async () => {
    if (isConnected) {
      endSession()
    } else {
      await startSession()
    }
  }, [isConnected, startSession, endSession])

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
        data-component="XAIRealTimeVoiceAgent"
        onClick={() => setIsPanelOpen(true)}
        aria-label="Open XAI assistant"
        className="fixed bottom-64 right-6 z-50 w-14 h-14 rounded-full bg-[#111827] border-2 border-white flex items-center justify-center shadow-lg hover:scale-105 transition-transform"
      >
        <Zap className="w-6 h-6 text-[#f9fafb]" />
      </button>
    )
  }

  return (
    <div
      data-component="XAIRealTimeVoiceAgent"
      className="fixed bottom-64 right-6 z-50 w-[300px] h-[420px] max-sm:w-[calc(100vw-24px)] max-sm:right-3 bg-[#111827] border border-[#e5e7eb] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#374151] flex-shrink-0">
        <span className="text-sm font-semibold text-[#f9fafb]">XAI Assistant</span>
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
          aria-label={isConnected ? 'Turn off voice' : 'Turn on voice'}
          className={`flex items-center gap-2 text-sm font-medium px-3 py-2 rounded-lg transition-colors ${
            isConnected
              ? 'bg-white text-[#111827]'
              : 'bg-[#1f2937] text-[#9ca3af] hover:text-[#f9fafb]'
          }`}
        >
          {isConnected ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          {isConnected ? 'Voice On' : 'Voice Off'}
        </button>

        <div className="flex gap-2">
          <input
            type="text"
            value={textInput}
            onChange={e => setTextInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={!isConnected}
            placeholder={isConnected ? 'Type a message...' : 'Enable voice first'}
            className="flex-1 bg-[#1f2937] text-[#f9fafb] placeholder-[#6b7280] text-sm rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-white disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <button
            onClick={handleSendText}
            disabled={!isConnected || !textInput.trim()}
            aria-label="Send message"
            className="bg-white text-[#111827] rounded-lg px-3 py-2 hover:bg-[#e5e7eb] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

```
npx jest src/components/XAIRealTimeVoiceAgent/index.test.tsx --no-coverage
```

Expected: PASS

- [ ] **Step 5: Commit**

```
git add src/components/XAIRealTimeVoiceAgent/index.tsx src/components/XAIRealTimeVoiceAgent/index.test.tsx
git commit -m "feat: add XAIRealTimeVoiceAgent UI component"
```

---

## Task 9: Wire Up Layout + Full Test Run

**Files:**
- Modify: `src/app/layout.tsx`

- [ ] **Step 1: Add import and conditional mount**

Open `src/app/layout.tsx`. Add the import after the existing voice agent imports:

```typescript
import { XAIRealTimeVoiceAgent } from '@/components/XAIRealTimeVoiceAgent'
```

Add the conditional render after the Gemini agent line:

```typescript
{process.env.ENABLE_XAI_VOICE_AGENT === 'true' && <XAIRealTimeVoiceAgent />}
```

The relevant section of `layout.tsx` after the change:

```typescript
import { OpenAIRealTimeVoiceAgent } from '@/components/OpenAIRealTimeVoiceAgent'
import { GeminiLiveVoiceAgent } from '@/components/GeminiLiveVoiceAgent'
import { XAIRealTimeVoiceAgent } from '@/components/XAIRealTimeVoiceAgent'

// ... inside <body>:
{process.env.ENABLE_ELEVENLABS_WIDGET === 'true' && <ElevenLabsWidget />}
{process.env.ENABLE_OPENAI_VOICE_AGENT === 'true' && <OpenAIRealTimeVoiceAgent />}
{process.env.ENABLE_GEMINI_VOICE_AGENT === 'true' && <GeminiLiveVoiceAgent />}
{process.env.ENABLE_XAI_VOICE_AGENT === 'true' && <XAIRealTimeVoiceAgent />}
```

- [ ] **Step 2: Run the full test suite**

```
npx jest --no-coverage
```

Expected: All tests PASS, no regressions in existing tests.

- [ ] **Step 3: Add env vars to .env.local**

Open `.env.local` (create if it doesn't exist) and add:

```
XAI_API_KEY=your_xai_api_key_here
XAI_REALTIME_MODEL=grok-voice-think-fast-1.0
ENABLE_XAI_VOICE_AGENT=true
```

Do not commit `.env.local` — it is already in `.gitignore`.

- [ ] **Step 4: Commit layout change**

```
git add src/app/layout.tsx
git commit -m "feat: mount XAIRealTimeVoiceAgent in layout"
```

- [ ] **Step 5: Update changelog.md**

Open `changelog.md` in the project root. Add under today's date header `03-MAY-2026` (create header if it doesn't exist):

```
03-MAY-2026
- Added XAIRealTimeVoiceAgent using xAI grok-voice-think-fast-1.0 with WebSocket + ephemeral token auth, matching features of existing OpenAI and Gemini voice agents
```

- [ ] **Step 6: Commit changelog**

```
git add changelog.md
git commit -m "docs: update changelog for XAI voice agent"
```

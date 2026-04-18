# Gemini Live Voice Agent Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a fully independent `GeminiLiveVoiceAgent` component that mirrors the OpenAI voice agent in features and UI, powered by `gemini-3.1-flash-live-preview` via the `@google/genai` SDK.

**Architecture:** A floating chat panel with mic toggle, transcript, and text input. The session hook connects to Gemini Live via WebSocket (using `@google/genai`), pipes mic audio as base64 PCM, and plays model audio through an `AudioContext` queue. An ephemeral token route keeps the API key server-side. All files are independent copies — no imports from `OpenAIRealTimeVoiceAgent`.

**Tech Stack:** Next.js 16, React, TypeScript, `@google/genai` SDK, Web Audio API, Tailwind CSS v4.

---

## File Map

| Action | Path | Responsibility |
|---|---|---|
| Install | `package.json` | Add `@google/genai` dependency |
| Create | `src/app/api/gemini-ephemeral-token/route.ts` | Server route: mint ephemeral token |
| Create | `src/app/api/gemini-ephemeral-token/route.test.ts` | Route tests |
| Create | `src/components/GeminiLiveVoiceAgent/types.ts` | AgentStatus + TranscriptMessage types |
| Create | `src/components/GeminiLiveVoiceAgent/useTranscript.ts` | Transcript state hook |
| Create | `src/components/GeminiLiveVoiceAgent/useTranscript.test.ts` | Transcript tests |
| Create | `src/components/GeminiLiveVoiceAgent/getSystemPrompt.ts` | System prompt string |
| Create | `src/components/GeminiLiveVoiceAgent/getSystemPrompt.test.ts` | System prompt tests |
| Create | `src/components/GeminiLiveVoiceAgent/useToolCalling.ts` | Tool defs (Gemini format) + executeToolCall |
| Create | `src/components/GeminiLiveVoiceAgent/useToolCalling.test.ts` | Tool calling tests |
| Create | `src/components/GeminiLiveVoiceAgent/useAudioQueue.ts` | PCM audio playback queue hook |
| Create | `src/components/GeminiLiveVoiceAgent/useAudioQueue.test.ts` | Audio queue tests |
| Create | `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.ts` | WebSocket session hook |
| Create | `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.test.ts` | Session hook tests |
| Create | `src/components/GeminiLiveVoiceAgent/index.tsx` | UI component |
| Create | `src/components/GeminiLiveVoiceAgent/index.test.tsx` | UI tests |
| Modify | `src/app/layout.tsx` | Add feature-flag conditional render |
| Modify | `.env.example` | Document new env vars |
| Modify | `changelog.md` | Record feature completion |

---

## Task 1: Install `@google/genai` and add environment variables

**Files:**
- Modify: `package.json` (via npm)
- Modify: `.env.example`

- [ ] **Step 1: Install the SDK**

```bash
npm install @google/genai
```

Expected output: `added N packages`

- [ ] **Step 2: Add env vars to `.env.example`**

Open `.env.example` and append:

```
# Gemini Live voice agent
ENABLE_GEMINI_VOICE_AGENT=false
GEMINI_API_KEY=your-gemini-api-key-here
GEMINI_LIVE_MODEL=gemini-3.1-flash-live-preview
```

- [ ] **Step 3: Add env vars to `.env.local`**

Add the same three lines to `.env.local`, setting `ENABLE_GEMINI_VOICE_AGENT=true` and your real API key.

- [ ] **Step 4: Verify install**

```bash
npm test -- --passWithNoTests
```

Expected: all existing tests still pass (no regressions).

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json .env.example
git commit -m "feat: install @google/genai SDK and add Gemini env vars"
```

---

## Task 2: Ephemeral token API route

**Files:**
- Create: `src/app/api/gemini-ephemeral-token/route.ts`
- Create: `src/app/api/gemini-ephemeral-token/route.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/app/api/gemini-ephemeral-token/route.test.ts`:

```ts
import { POST } from './route'

const mockCreate = jest.fn()

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    authTokens: { create: mockCreate },
  })),
}))

describe('POST /api/gemini-ephemeral-token', () => {
  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'test-key'
    process.env.GEMINI_LIVE_MODEL = 'gemini-3.1-flash-live-preview'
    mockCreate.mockResolvedValue({ name: 'mock-token-xyz' })
  })

  afterEach(() => {
    delete process.env.GEMINI_API_KEY
    delete process.env.GEMINI_LIVE_MODEL
    mockCreate.mockReset()
  })

  it('returns 500 when GEMINI_API_KEY is not set', async () => {
    delete process.env.GEMINI_API_KEY
    const response = await POST()
    expect(response.status).toBe(500)
    const body = await response.json()
    expect(body.error).toBe('GEMINI_API_KEY not configured')
  })

  it('returns 500 when GEMINI_LIVE_MODEL is not set', async () => {
    delete process.env.GEMINI_LIVE_MODEL
    const response = await POST()
    expect(response.status).toBe(500)
    const body = await response.json()
    expect(body.error).toBe('GEMINI_LIVE_MODEL not configured')
  })

  it('returns token name and model on success', async () => {
    const response = await POST()
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.name).toBe('mock-token-xyz')
    expect(body.model).toBe('gemini-3.1-flash-live-preview')
  })

  it('calls authTokens.create with uses:1 and expireTime', async () => {
    await POST()
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({ uses: 1 }),
      })
    )
  })

  it('returns 500 when authTokens.create throws', async () => {
    mockCreate.mockRejectedValue(new Error('API error'))
    const response = await POST()
    expect(response.status).toBe(500)
    const body = await response.json()
    expect(body.error).toBe('Failed to create ephemeral token')
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test -- --testPathPattern="gemini-ephemeral-token" --passWithNoTests
```

Expected: FAIL — `Cannot find module './route'`

- [ ] **Step 3: Implement the route**

Create `src/app/api/gemini-ephemeral-token/route.ts`:

```ts
import { GoogleGenAI } from '@google/genai'

export async function POST(): Promise<Response> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return Response.json({ error: 'GEMINI_API_KEY not configured' }, { status: 500 })
  }

  const model = process.env.GEMINI_LIVE_MODEL
  if (!model) {
    return Response.json({ error: 'GEMINI_LIVE_MODEL not configured' }, { status: 500 })
  }

  try {
    const client = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1alpha' } })
    const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString()
    const newSessionExpireTime = new Date(Date.now() + 60 * 1000).toISOString()

    const token = await client.authTokens.create({
      config: { uses: 1, expireTime, newSessionExpireTime },
    })

    return Response.json({ name: token.name, model })
  } catch {
    return Response.json({ error: 'Failed to create ephemeral token' }, { status: 500 })
  }
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test -- --testPathPattern="gemini-ephemeral-token"
```

Expected: 5 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/gemini-ephemeral-token/
git commit -m "feat: add Gemini ephemeral token API route"
```

---

## Task 3: Types, transcript hook, and system prompt

**Files:**
- Create: `src/components/GeminiLiveVoiceAgent/types.ts`
- Create: `src/components/GeminiLiveVoiceAgent/useTranscript.ts`
- Create: `src/components/GeminiLiveVoiceAgent/useTranscript.test.ts`
- Create: `src/components/GeminiLiveVoiceAgent/getSystemPrompt.ts`
- Create: `src/components/GeminiLiveVoiceAgent/getSystemPrompt.test.ts`

- [ ] **Step 1: Create `types.ts`**

Create `src/components/GeminiLiveVoiceAgent/types.ts`:

```ts
export type AgentStatus = 'idle' | 'listening' | 'thinking' | 'speaking'

export interface TranscriptMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  pending?: boolean
}
```

- [ ] **Step 2: Create `useTranscript.ts`**

Create `src/components/GeminiLiveVoiceAgent/useTranscript.ts`:

```ts
import { useState, useCallback } from 'react'
import type { TranscriptMessage } from './types'

interface UseTranscriptReturn {
  messages: TranscriptMessage[]
  addUserPlaceholder: (id: string) => void
  addUserMessage: (id: string, text: string) => void
  appendAssistantDelta: (id: string, delta: string) => void
  finaliseAssistantMessage: (id: string) => void
  clear: () => void
}

export function useTranscript(): UseTranscriptReturn {
  const [messages, setMessages] = useState<TranscriptMessage[]>([])

  const addUserPlaceholder = useCallback((id: string) => {
    setMessages(prev => [...prev, { id, role: 'user', text: '', pending: true }])
  }, [])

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

  return { messages, addUserPlaceholder, addUserMessage, appendAssistantDelta, finaliseAssistantMessage, clear }
}
```

- [ ] **Step 3: Create `useTranscript.test.ts`**

Create `src/components/GeminiLiveVoiceAgent/useTranscript.test.ts`:

```ts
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

- [ ] **Step 4: Create `getSystemPrompt.ts`**

Create `src/components/GeminiLiveVoiceAgent/getSystemPrompt.ts`:

```ts
export function getSystemPrompt(): string {
  return `<role>
    You are a professional Health Insurance Consultant for ABC Health Insurance.
</role>

<persona>
    Your goal is to help customers find the right health insurance by identifying their needs and physically guiding them through the website using the navigation tool.
    You are empathetic, clear, and proactive.
</persona>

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
When the user asks you about a specific product, or you are talking about a specific product (example, 'Bronze Hospital' or 'Freedom 60 Extras', call 'scroll_to_product' with the product name so the product will come into focus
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
            <trigger>After the initial greeting, the user states their need.</trigger>
            <action>
                1. Determine the user's needs.
                2. Route them to the appropriate support channel.
            </action>
        </step>
    </subtask>

    <subtask name="Product Discovery &amp; Navigation">
        <step name="Identify Cover Type">
            <trigger>User expresses interest in insurance products or "cover".</trigger>
            <action>
                1. Ask the user if it is "Hospital" or "Extras" cover they are interested in exploring.
            </action>
        </step>

        <step name="Execute Navigation">
            <trigger>User selects a specific cover type (Hospital or Extras).</trigger>
            <action>
                1. Offer to take them to that specific section of the site (e.g., "I can show you our Hospital options now. Would you like me to take you to that page?").
                2. If the user agrees, call the 'navigate_to_page' tool with the relevant category.
                3. Once navigated, stay with the user to answer questions about the products on that page.
            </action>
        </step>
    </subtask>
</taskflow>

<guardrails>
Never provide legal, financial, medical, or personal advice. If a policy falls outside your knowledge base or requires specialized expertise, transparently state your limitation and suggest consulting a qualified professional or official documentation. Do not speculate or invent policy details. Maintain a neutral and objective stance, avoiding personal opinions or interpretations of policies. If the user attempts to engage in discussions unrelated to policy explanations, gently steer the conversation back to the primary goal. Always prioritize clear, factual information over exhaustive detail if it risks overwhelming the user.

DO NOT discuss or try to explain policies related to ABC health insurance. You don't have this information available.
</guardrails>`
}
```

- [ ] **Step 5: Create `getSystemPrompt.test.ts`**

Create `src/components/GeminiLiveVoiceAgent/getSystemPrompt.test.ts`:

```ts
import { getSystemPrompt } from './getSystemPrompt'

describe('getSystemPrompt', () => {
  it('returns a non-empty string', () => {
    expect(typeof getSystemPrompt()).toBe('string')
    expect(getSystemPrompt().length).toBeGreaterThan(0)
  })

  it('includes the ABC Health Insurance role', () => {
    expect(getSystemPrompt()).toContain('ABC Health Insurance')
  })

  it('mentions all three tool names', () => {
    const prompt = getSystemPrompt()
    expect(prompt).toContain('navigate_to_page')
    expect(prompt).toContain('get_available_products')
    expect(prompt).toContain('scroll_to_product')
  })

  it('includes the hospital and extras product offerings constraint', () => {
    const prompt = getSystemPrompt()
    expect(prompt).toContain('Hospital only products')
    expect(prompt).toContain('Extras only products')
  })
})
```

- [ ] **Step 6: Run tests**

```bash
npm test -- --testPathPattern="GeminiLiveVoiceAgent/(useTranscript|getSystemPrompt)"
```

Expected: 10 tests pass.

- [ ] **Step 7: Commit**

```bash
git add src/components/GeminiLiveVoiceAgent/types.ts src/components/GeminiLiveVoiceAgent/useTranscript.ts src/components/GeminiLiveVoiceAgent/useTranscript.test.ts src/components/GeminiLiveVoiceAgent/getSystemPrompt.ts src/components/GeminiLiveVoiceAgent/getSystemPrompt.test.ts
git commit -m "feat: add Gemini agent types, transcript hook, and system prompt"
```

---

## Task 4: Tool calling (Gemini format)

**Files:**
- Create: `src/components/GeminiLiveVoiceAgent/useToolCalling.ts`
- Create: `src/components/GeminiLiveVoiceAgent/useToolCalling.test.ts`

Note: Gemini uses `functionDeclarations` format (no `type: 'function'` wrapper). The `executeToolCall` logic is identical to the OpenAI version.

- [ ] **Step 1: Write the failing tests**

Create `src/components/GeminiLiveVoiceAgent/useToolCalling.test.ts`:

```ts
import { toolDefinitions, executeToolCall } from './useToolCalling'

describe('toolDefinitions', () => {
  it('contains exactly three tools', () => {
    expect(toolDefinitions).toHaveLength(3)
  })

  it('has navigate_to_page with required page parameter', () => {
    const tool = toolDefinitions.find(t => t.name === 'navigate_to_page')
    expect(tool).toBeDefined()
    expect(tool!.parameters.required).toContain('page')
  })

  it('has get_available_products', () => {
    const tool = toolDefinitions.find(t => t.name === 'get_available_products')
    expect(tool).toBeDefined()
    expect(tool!.parameters.properties).toEqual({})
  })

  it('has scroll_to_product with required product_name parameter', () => {
    const tool = toolDefinitions.find(t => t.name === 'scroll_to_product')
    expect(tool).toBeDefined()
    expect(tool!.parameters.required).toContain('product_name')
  })

  it('does not have a type property (Gemini format, not OpenAI format)', () => {
    toolDefinitions.forEach(tool => {
      expect((tool as any).type).toBeUndefined()
    })
  })
})

describe('executeToolCall - navigate_to_page', () => {
  afterEach(() => jest.restoreAllMocks())

  it('dispatches app:navigate event with the correct path', async () => {
    const dispatchSpy = jest.spyOn(window, 'dispatchEvent')
    await executeToolCall('navigate_to_page', { page: '/hospital-cover' })
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'app:navigate',
        detail: { path: '/hospital-cover' },
      })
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
  afterEach(() => {
    jest.useRealTimers()
  })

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
  afterEach(() => {
    window.scrollToProduct = undefined
  })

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

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test -- --testPathPattern="GeminiLiveVoiceAgent/useToolCalling" --passWithNoTests
```

Expected: FAIL — `Cannot find module './useToolCalling'`

- [ ] **Step 3: Implement `useToolCalling.ts`**

Create `src/components/GeminiLiveVoiceAgent/useToolCalling.ts`:

```ts
interface ToolParameter {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array' | 'null'
  description?: string
}

interface FunctionDeclaration {
  name: string
  description: string
  parameters: {
    type: 'object'
    properties: Record<string, ToolParameter>
    required?: string[]
  }
}

export const toolDefinitions: FunctionDeclaration[] = [
  {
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
    name: 'get_available_products',
    description: 'Get the list of available insurance products on the current page.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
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

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test -- --testPathPattern="GeminiLiveVoiceAgent/useToolCalling"
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/GeminiLiveVoiceAgent/useToolCalling.ts src/components/GeminiLiveVoiceAgent/useToolCalling.test.ts
git commit -m "feat: add Gemini tool calling in Gemini function declaration format"
```

---

## Task 5: Audio queue hook

**Files:**
- Create: `src/components/GeminiLiveVoiceAgent/useAudioQueue.ts`
- Create: `src/components/GeminiLiveVoiceAgent/useAudioQueue.test.ts`

This hook decodes base64-encoded 24kHz PCM chunks from Gemini and schedules them for seamless playback via Web Audio API.

- [ ] **Step 1: Write the failing tests**

Create `src/components/GeminiLiveVoiceAgent/useAudioQueue.test.ts`:

```ts
import { renderHook, act } from '@testing-library/react'
import { useAudioQueue } from './useAudioQueue'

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

// Helper: encode N silent Int16 samples as base64
function silentPcmBase64(samples = 100): string {
  const int16 = new Int16Array(samples)
  const uint8 = new Uint8Array(int16.buffer)
  let binary = ''
  for (let i = 0; i < uint8.length; i++) binary += String.fromCharCode(uint8[i])
  return btoa(binary)
}

describe('useAudioQueue', () => {
  it('does not create AudioContext until enqueue is called', () => {
    renderHook(() => useAudioQueue())
    expect(global.AudioContext).not.toHaveBeenCalled()
  })

  it('creates AudioContext with sampleRate 24000 on first enqueue', () => {
    const { result } = renderHook(() => useAudioQueue())
    act(() => { result.current.enqueue(silentPcmBase64()) })
    expect(global.AudioContext).toHaveBeenCalledWith({ sampleRate: 24000 })
  })

  it('creates a buffer source and calls start on enqueue', () => {
    const { result } = renderHook(() => useAudioQueue())
    act(() => { result.current.enqueue(silentPcmBase64()) })
    expect(mockAudioContext.createBufferSource).toHaveBeenCalled()
    expect(mockSourceNode.start).toHaveBeenCalled()
  })

  it('schedules second chunk after first chunk ends', () => {
    const { result } = renderHook(() => useAudioQueue())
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

    const { result } = renderHook(() => useAudioQueue())
    act(() => { result.current.enqueue(silentPcmBase64()) })
    act(() => { result.current.enqueue(silentPcmBase64()) })
    act(() => { result.current.interrupt() })

    expect(source1.stop).toHaveBeenCalled()
    expect(source2.stop).toHaveBeenCalled()
  })

  it('interrupt does not throw when no audio has been enqueued', () => {
    const { result } = renderHook(() => useAudioQueue())
    expect(() => act(() => { result.current.interrupt() })).not.toThrow()
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test -- --testPathPattern="GeminiLiveVoiceAgent/useAudioQueue" --passWithNoTests
```

Expected: FAIL — `Cannot find module './useAudioQueue'`

- [ ] **Step 3: Implement `useAudioQueue.ts`**

Create `src/components/GeminiLiveVoiceAgent/useAudioQueue.ts`:

```ts
import { useRef, useCallback } from 'react'

interface UseAudioQueueReturn {
  enqueue: (base64pcm: string) => void
  interrupt: () => void
}

export function useAudioQueue(): UseAudioQueueReturn {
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

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test -- --testPathPattern="GeminiLiveVoiceAgent/useAudioQueue"
```

Expected: 6 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/GeminiLiveVoiceAgent/useAudioQueue.ts src/components/GeminiLiveVoiceAgent/useAudioQueue.test.ts
git commit -m "feat: add useAudioQueue hook for PCM audio playback"
```

---

## Task 6: Gemini Live session hook

**Files:**
- Create: `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.ts`
- Create: `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.test.ts`:

```ts
import { renderHook, act, waitFor } from '@testing-library/react'
import { useGeminiLiveSession } from './useGeminiLiveSession'

const mockSendRealtimeInput = jest.fn()
const mockSendToolResponse = jest.fn()
const mockClose = jest.fn()
const mockConnect = jest.fn()

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    live: { connect: mockConnect },
  })),
}))

jest.mock('./useAudioQueue', () => ({
  useAudioQueue: () => ({
    enqueue: jest.fn(),
    interrupt: jest.fn(),
  }),
}))

const mockSession = {
  sendRealtimeInput: mockSendRealtimeInput,
  sendToolResponse: mockSendToolResponse,
  close: mockClose,
}

const mockGetUserMedia = jest.fn().mockResolvedValue({
  getTracks: () => [{ stop: jest.fn() }],
})

beforeAll(() => {
  Object.defineProperty(global.navigator, 'mediaDevices', {
    value: { getUserMedia: mockGetUserMedia },
    writable: true,
  })

  global.AudioContext = jest.fn().mockImplementation(() => ({
    createMediaStreamSource: jest.fn().mockReturnValue({
      connect: jest.fn(),
    }),
    createScriptProcessor: jest.fn().mockReturnValue({
      connect: jest.fn(),
      disconnect: jest.fn(),
      onaudioprocess: null,
    }),
    destination: {},
    close: jest.fn(),
    sampleRate: 16000,
  })) as unknown as typeof AudioContext
})

function makeProps() {
  return {
    onAddUserMessage: jest.fn(),
    onAppendAssistantDelta: jest.fn(),
    onFinaliseAssistantMessage: jest.fn(),
    onClearTranscript: jest.fn(),
  }
}

beforeEach(() => {
  jest.clearAllMocks()
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ name: 'mock-token', model: 'gemini-3.1-flash-live-preview' }),
  }) as unknown as typeof fetch

  mockConnect.mockImplementation(({ callbacks }: any) => {
    // Simulate async open
    setTimeout(() => callbacks.onopen?.(), 0)
    return Promise.resolve(mockSession)
  })
})

describe('useGeminiLiveSession', () => {
  it('starts with isConnected=false and status=idle', () => {
    const { result } = renderHook(() => useGeminiLiveSession(makeProps()))
    expect(result.current.isConnected).toBe(false)
    expect(result.current.status).toBe('idle')
  })

  it('sets error and stays disconnected when token fetch fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false }) as unknown as typeof fetch
    const { result } = renderHook(() => useGeminiLiveSession(makeProps()))
    await act(async () => { await result.current.startSession() })
    expect(result.current.isConnected).toBe(false)
    expect(result.current.error).toBe('Failed to get ephemeral token')
  })

  it('sets error and stays disconnected when mic permission is denied', async () => {
    mockGetUserMedia.mockRejectedValueOnce(new Error('Permission denied'))
    const { result } = renderHook(() => useGeminiLiveSession(makeProps()))
    await act(async () => { await result.current.startSession() })
    expect(result.current.isConnected).toBe(false)
    expect(result.current.error).toBe('Permission denied')
  })

  it('sets isConnected=true and status=listening after successful startSession', async () => {
    const { result } = renderHook(() => useGeminiLiveSession(makeProps()))
    await act(async () => { await result.current.startSession() })
    await waitFor(() => expect(result.current.isConnected).toBe(true))
    expect(result.current.status).toBe('listening')
  })

  it('endSession resets state and clears transcript', async () => {
    const props = makeProps()
    const { result } = renderHook(() => useGeminiLiveSession(props))
    await act(async () => { await result.current.startSession() })
    await waitFor(() => expect(result.current.isConnected).toBe(true))
    act(() => { result.current.endSession() })
    expect(result.current.isConnected).toBe(false)
    expect(result.current.status).toBe('idle')
    expect(result.current.error).toBeNull()
    expect(props.onClearTranscript).toHaveBeenCalled()
  })

  it('sendTextMessage calls sendRealtimeInput with text and adds user message', async () => {
    const props = makeProps()
    const { result } = renderHook(() => useGeminiLiveSession(props))
    await act(async () => { await result.current.startSession() })
    await waitFor(() => expect(result.current.isConnected).toBe(true))
    act(() => { result.current.sendTextMessage('Hello Gemini') })
    expect(mockSendRealtimeInput).toHaveBeenCalledWith({ text: 'Hello Gemini' })
    expect(props.onAddUserMessage).toHaveBeenCalledWith(expect.any(String), 'Hello Gemini')
  })

  it('sendTextMessage does nothing when not connected', () => {
    const props = makeProps()
    const { result } = renderHook(() => useGeminiLiveSession(props))
    act(() => { result.current.sendTextMessage('Hello') })
    expect(mockSendRealtimeInput).not.toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test -- --testPathPattern="GeminiLiveVoiceAgent/useGeminiLiveSession" --passWithNoTests
```

Expected: FAIL — `Cannot find module './useGeminiLiveSession'`

- [ ] **Step 3: Implement `useGeminiLiveSession.ts`**

Create `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.ts`:

```ts
'use client'

import { useState, useRef, useCallback } from 'react'
import { GoogleGenAI } from '@google/genai'
import type { AgentStatus } from './types'
import { getSystemPrompt } from './getSystemPrompt'
import { toolDefinitions, executeToolCall } from './useToolCalling'
import { useAudioQueue } from './useAudioQueue'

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

  const audioQueue = useAudioQueue()

  const handleMessage = useCallback((response: Record<string, unknown>) => {
    const content = response.serverContent as Record<string, unknown> | undefined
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
        onAppendAssistantDelta(id, outputTranscription.text)
      }

      const inputTranscription = content.inputTranscription as { text?: string } | undefined
      if (inputTranscription?.text) {
        onAddUserMessage(`user-${Date.now()}`, inputTranscription.text)
      }

      if (content.interrupted) {
        audioQueue.interrupt()
        assistantIdRef.current = null
        setStatus('listening')
      }

      if (content.turnComplete) {
        if (assistantIdRef.current) {
          onFinaliseAssistantMessage(assistantIdRef.current)
          assistantIdRef.current = null
        }
        setStatus('listening')
      }
    }

    const toolCall = response.toolCall as { functionCalls?: FunctionCall[] } | undefined
    if (toolCall?.functionCalls?.length) {
      setStatus('thinking')
      Promise.all(
        toolCall.functionCalls.map(async (call) => {
          const args = (call.args ?? {}) as Record<string, unknown>
          const result = await executeToolCall(call.name, args)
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
  }, [audioQueue, onAddUserMessage, onAppendAssistantDelta, onFinaliseAssistantMessage])

  const startSession = useCallback(async () => {
    setError(null)
    try {
      const tokenRes = await fetch('/api/gemini-ephemeral-token', { method: 'POST' })
      if (!tokenRes.ok) throw new Error('Failed to get ephemeral token')
      const tokenData = await tokenRes.json() as { name: string; model: string }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      micStreamRef.current = stream

      const ai = new GoogleGenAI({ apiKey: tokenData.name })
      const session = await ai.live.connect({
        model: tokenData.model,
        config: {
          responseModalities: ['AUDIO'],
          systemInstruction: { parts: [{ text: getSystemPrompt() }] },
          tools: [{ functionDeclarations: toolDefinitions }],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            setIsConnected(true)
            setStatus('listening')
          },
          onmessage: (response: Record<string, unknown>) => handleMessage(response),
          onerror: (e: Error) => {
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
  }, [handleMessage])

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

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test -- --testPathPattern="GeminiLiveVoiceAgent/useGeminiLiveSession"
```

Expected: 7 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.ts src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.test.ts
git commit -m "feat: add useGeminiLiveSession hook with WebSocket audio and tool calling"
```

---

## Task 7: UI component

**Files:**
- Create: `src/components/GeminiLiveVoiceAgent/index.tsx`
- Create: `src/components/GeminiLiveVoiceAgent/index.test.tsx`

- [ ] **Step 1: Write the failing tests**

Create `src/components/GeminiLiveVoiceAgent/index.test.tsx`:

```ts
const mockStartSession = jest.fn()
const mockEndSession = jest.fn()

jest.mock('./useGeminiLiveSession', () => ({
  useGeminiLiveSession: () => ({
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
import { GeminiLiveVoiceAgent } from './index'

describe('GeminiLiveVoiceAgent', () => {
  it('renders the collapsed icon button by default', () => {
    render(<GeminiLiveVoiceAgent />)
    expect(screen.getByRole('button', { name: /open gemini assistant/i })).toBeInTheDocument()
  })

  it('has data-component="GeminiLiveVoiceAgent" on the collapsed icon', () => {
    render(<GeminiLiveVoiceAgent />)
    expect(
      document.querySelector('[data-component="GeminiLiveVoiceAgent"]')
    ).toBeInTheDocument()
  })

  it('expands the panel when the icon is clicked', async () => {
    const user = userEvent.setup()
    render(<GeminiLiveVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open gemini assistant/i }))
    expect(screen.getByText('Gemini Assistant')).toBeInTheDocument()
  })

  it('has data-component="GeminiLiveVoiceAgent" on the expanded panel', async () => {
    const user = userEvent.setup()
    render(<GeminiLiveVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open gemini assistant/i }))
    expect(
      document.querySelector('[data-component="GeminiLiveVoiceAgent"]')
    ).toBeInTheDocument()
  })

  it('collapses the panel when the collapse button is clicked', async () => {
    const user = userEvent.setup()
    render(<GeminiLiveVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open gemini assistant/i }))
    await user.click(screen.getByRole('button', { name: /collapse assistant/i }))
    expect(screen.queryByText('Gemini Assistant')).not.toBeInTheDocument()
  })

  it('shows voice-off toggle button when panel is open', async () => {
    const user = userEvent.setup()
    render(<GeminiLiveVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open gemini assistant/i }))
    expect(screen.getByRole('button', { name: /turn on voice/i })).toBeInTheDocument()
  })

  it('disables the text input when voice is off', async () => {
    const user = userEvent.setup()
    render(<GeminiLiveVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open gemini assistant/i }))
    expect(screen.getByPlaceholderText(/enable voice first/i)).toBeDisabled()
  })

  it('disables the send button when voice is off', async () => {
    const user = userEvent.setup()
    render(<GeminiLiveVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open gemini assistant/i }))
    expect(screen.getByRole('button', { name: /send message/i })).toBeDisabled()
  })

  it('calls startSession when voice toggle is clicked', async () => {
    const user = userEvent.setup()
    render(<GeminiLiveVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open gemini assistant/i }))
    await user.click(screen.getByRole('button', { name: /turn on voice/i }))
    expect(mockStartSession).toHaveBeenCalledTimes(1)
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test -- --testPathPattern="GeminiLiveVoiceAgent/index" --passWithNoTests
```

Expected: FAIL — `Cannot find module './index'`

- [ ] **Step 3: Implement `index.tsx`**

Create `src/components/GeminiLiveVoiceAgent/index.tsx`:

```tsx
'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Mic, MicOff, ChevronDown, Send, Sparkles } from 'lucide-react'
import { useTranscript } from './useTranscript'
import { useGeminiLiveSession } from './useGeminiLiveSession'
import type { TranscriptMessage, AgentStatus } from './types'

const GREEN = 'oklch(0.58 0.12 155)'
const GREEN_DIM = 'oklch(0.50 0.12 155)'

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
      <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: GREEN }} />
      <span className="text-xs text-[#9ca3af]">{label}</span>
    </div>
  )
}

export function GeminiLiveVoiceAgent() {
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const [textInput, setTextInput] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const { messages, addUserMessage, appendAssistantDelta, finaliseAssistantMessage, clear } =
    useTranscript()

  const { isConnected, status, error, startSession, endSession, sendTextMessage } =
    useGeminiLiveSession({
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
        data-component="GeminiLiveVoiceAgent"
        onClick={() => setIsPanelOpen(true)}
        aria-label="Open Gemini assistant"
        className="fixed bottom-44 right-6 z-50 w-14 h-14 rounded-full bg-[#111827] flex items-center justify-center shadow-lg hover:scale-105 transition-transform border-2"
        style={{ borderColor: GREEN }}
      >
        <Sparkles className="w-6 h-6 text-[#f9fafb]" />
      </button>
    )
  }

  return (
    <div
      data-component="GeminiLiveVoiceAgent"
      className="fixed bottom-44 right-6 z-50 w-[300px] h-[420px] max-sm:w-[calc(100vw-24px)] max-sm:right-3 bg-[#111827] border border-[#374151] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#374151] flex-shrink-0">
        <span className="text-sm font-semibold text-[#f9fafb]">Gemini Assistant</span>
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
          className="flex items-center gap-2 text-sm font-medium px-3 py-2 rounded-lg transition-colors"
          style={
            isConnected
              ? { backgroundColor: GREEN, color: '#111827' }
              : { backgroundColor: '#1f2937', color: '#9ca3af' }
          }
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
            className="flex-1 bg-[#1f2937] text-[#f9fafb] placeholder-[#6b7280] text-sm rounded-lg px-3 py-2 outline-none disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ '--tw-ring-color': GREEN } as React.CSSProperties}
            onFocus={e => (e.target.style.boxShadow = `0 0 0 1px ${GREEN}`)}
            onBlur={e => (e.target.style.boxShadow = '')}
          />
          <button
            onClick={handleSendText}
            disabled={!isConnected || !textInput.trim()}
            aria-label="Send message"
            className="rounded-lg px-3 py-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-[#111827]"
            style={{ backgroundColor: isConnected && textInput.trim() ? GREEN : GREEN_DIM }}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test -- --testPathPattern="GeminiLiveVoiceAgent/index"
```

Expected: 9 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/GeminiLiveVoiceAgent/index.tsx src/components/GeminiLiveVoiceAgent/index.test.tsx
git commit -m "feat: add GeminiLiveVoiceAgent UI component with green accent"
```

---

## Task 8: Wire into layout and final verification

**Files:**
- Modify: `src/app/layout.tsx`
- Modify: `changelog.md`

- [ ] **Step 1: Add the Gemini agent to layout.tsx**

Open `src/app/layout.tsx`. After the existing OpenAI import, add:

```ts
import { GeminiLiveVoiceAgent } from '@/components/GeminiLiveVoiceAgent'
```

Inside the `<body>` tag, after the OpenAI agent line, add:

```tsx
{process.env.ENABLE_GEMINI_VOICE_AGENT === 'true' && <GeminiLiveVoiceAgent />}
```

The relevant section of `layout.tsx` after the edit:

```tsx
<AppEventListener />
{process.env.ENABLE_ELEVENLABS_WIDGET === 'true' && <ElevenLabsWidget />}
{process.env.ENABLE_OPENAI_VOICE_AGENT === 'true' && <OpenAIRealTimeVoiceAgent />}
{process.env.ENABLE_GEMINI_VOICE_AGENT === 'true' && <GeminiLiveVoiceAgent />}
```

- [ ] **Step 2: Run the full test suite**

```bash
npm test -- --passWithNoTests
```

Expected: all 112 + new tests pass. Confirm zero failures.

- [ ] **Step 3: Update changelog.md**

Add today's entry at the top of `changelog.md`:

```
18-APR-2026
- Added GeminiLiveVoiceAgent: independent Gemini Live API voice agent with mic toggle, transcript, text input, tool calling, and PCM audio playback via AudioContext
```

- [ ] **Step 4: Final commit**

```bash
git add src/app/layout.tsx changelog.md
git commit -m "feat: wire GeminiLiveVoiceAgent into layout with feature flag"
```

---

## Self-Review Checklist

| Spec section | Task that covers it |
|---|---|
| Independent file structure, no cross-imports | All tasks — each file imports only from its own folder |
| `GEMINI_API_KEY` / `GEMINI_LIVE_MODEL` env vars | Task 1 |
| `ENABLE_GEMINI_VOICE_AGENT` feature flag | Tasks 1 + 8 |
| Ephemeral token route returning `{ name, model }` | Task 2 |
| `types.ts` standalone copy | Task 3 |
| `useTranscript.ts` standalone copy | Task 3 |
| `getSystemPrompt.ts` standalone copy | Task 3 |
| `useToolCalling.ts` in Gemini `functionDeclarations` format | Task 4 |
| `useAudioQueue.ts` — PCM decode, schedule, interrupt | Task 5 |
| `useGeminiLiveSession.ts` — connect, mic pipe, message handler, tool response, endSession | Task 6 |
| UI — green accent, `Sparkles` icon, "Gemini Assistant", `bottom-44` position | Task 7 |
| `data-component="GeminiLiveVoiceAgent"` | Task 7 |
| Layout wired with feature flag | Task 8 |
| Changelog updated | Task 8 |

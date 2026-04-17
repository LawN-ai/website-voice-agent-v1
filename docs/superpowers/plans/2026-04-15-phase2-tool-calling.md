# Phase 2: Tool Calling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add client-side tool calling (`navigate_to_page`, `get_available_products`, `scroll_to_product`) to the OpenAI Realtime Voice Agent via the WebRTC data channel.

**Architecture:** Tool definitions and executors live in a new `useToolCalling.ts` (plain TypeScript, no React). `useVoiceSession.ts` imports the definitions, injects them into `session.update`, and dispatches `executeToolCall` when `response.done` contains a `function_call` output. The full XML system prompt (ported from ElevenLabs with two corrections) is loaded into `getSystemPrompt.ts`. No files outside `src/components/OpenAIRealTimeVoiceAgent/` are modified.

**Tech Stack:** TypeScript, Jest, React Testing Library, OpenAI Realtime API (WebRTC data channel), window CustomEvent bus.

---

## File Map

| File | Status | What changes |
|---|---|---|
| `src/components/OpenAIRealTimeVoiceAgent/useToolCalling.ts` | **Create** | Tool definitions + executors |
| `src/components/OpenAIRealTimeVoiceAgent/useToolCalling.test.ts` | **Create** | Unit tests for the above |
| `src/components/OpenAIRealTimeVoiceAgent/getSystemPrompt.ts` | **Modify** | Replace one-liner with full XML prompt |
| `src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.ts` | **Modify** | Inject tools into session.update; handle function_call in response.done |

---

## Task 1: Tool definitions — write test first

**Files:**
- Create: `src/components/OpenAIRealTimeVoiceAgent/useToolCalling.test.ts`
- Create: `src/components/OpenAIRealTimeVoiceAgent/useToolCalling.ts`

- [ ] **Step 1: Write the failing tests for `toolDefinitions`**

Create `src/components/OpenAIRealTimeVoiceAgent/useToolCalling.test.ts`:

```ts
import { toolDefinitions, executeToolCall } from './useToolCalling'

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
  })

  it('has scroll_to_product with required product_name parameter', () => {
    const tool = toolDefinitions.find(t => t.name === 'scroll_to_product')
    expect(tool).toBeDefined()
    expect(tool!.type).toBe('function')
    expect(tool!.parameters.required).toContain('product_name')
  })
})
```

- [ ] **Step 2: Run the tests — expect them to fail (module not found)**

```bash
npx jest useToolCalling --no-coverage
```

Expected: `Cannot find module './useToolCalling'`

- [ ] **Step 3: Create `useToolCalling.ts` with `toolDefinitions` only**

Create `src/components/OpenAIRealTimeVoiceAgent/useToolCalling.ts`:

```ts
interface ToolParameter {
  type: string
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

export function executeToolCall(_name: string, _args: Record<string, unknown>): Promise<string> {
  return Promise.resolve(JSON.stringify({ status: 'error', message: 'Not implemented' }))
}
```

- [ ] **Step 4: Run the tests — expect `toolDefinitions` tests to pass**

```bash
npx jest useToolCalling --no-coverage
```

Expected: 4 `toolDefinitions` tests pass. `executeToolCall` tests not written yet.

- [ ] **Step 5: Commit**

```bash
git add src/components/OpenAIRealTimeVoiceAgent/useToolCalling.ts src/components/OpenAIRealTimeVoiceAgent/useToolCalling.test.ts
git commit -m "feat: scaffold useToolCalling with toolDefinitions"
```

---

## Task 2: Implement `navigate_to_page` executor

**Files:**
- Modify: `src/components/OpenAIRealTimeVoiceAgent/useToolCalling.test.ts`
- Modify: `src/components/OpenAIRealTimeVoiceAgent/useToolCalling.ts`

- [ ] **Step 1: Add failing tests for `navigate_to_page`**

Append to the `describe` block in `useToolCalling.test.ts`:

```ts
describe('executeToolCall - navigate_to_page', () => {
  afterEach(() => jest.restoreAllMocks())

  it('dispatches app:navigate event with the correct path', async () => {
    const dispatchSpy = jest.spyOn(window, 'dispatchEvent')
    await executeToolCall('navigate_to_page', { page: '/hospital-cover' })
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'app:navigate' })
    )
  })

  it('returns success status', async () => {
    jest.spyOn(window, 'dispatchEvent')
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/hospital-cover' }))
    expect(result.status).toBe('success')
  })

  it('suggests get_available_products for /hospital-cover', async () => {
    jest.spyOn(window, 'dispatchEvent')
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/hospital-cover' }))
    expect(result.suggested_next_action).toBe('get_available_products')
  })

  it('suggests get_available_products for /extras-cover', async () => {
    jest.spyOn(window, 'dispatchEvent')
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/extras-cover' }))
    expect(result.suggested_next_action).toBe('get_available_products')
  })

  it('does not suggest get_available_products for other pages', async () => {
    jest.spyOn(window, 'dispatchEvent')
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/about' }))
    expect(result.suggested_next_action).toBeUndefined()
  })
})
```

- [ ] **Step 2: Run — expect these tests to fail**

```bash
npx jest useToolCalling --no-coverage
```

Expected: 5 new tests fail (returns `'Not implemented'`).

- [ ] **Step 3: Implement `navigate_to_page` handler and wire up `executeToolCall`**

Replace the entire content of `useToolCalling.ts` with:

```ts
interface ToolParameter {
  type: string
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
  const page = args.page as string
  try {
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
  } catch {
    return JSON.stringify({ status: 'error', message: `Failed to navigate to ${page}.` })
  }
}

function handleGetAvailableProducts(): Promise<string> {
  return Promise.resolve(JSON.stringify({ status: 'error', message: 'Not implemented' }))
}

function handleScrollToProduct(args: Record<string, unknown>): string {
  return JSON.stringify({ status: 'error', message: 'Not implemented' })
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

- [ ] **Step 4: Run — expect all `navigate_to_page` tests to pass**

```bash
npx jest useToolCalling --no-coverage
```

Expected: All 9 tests so far pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/OpenAIRealTimeVoiceAgent/useToolCalling.ts src/components/OpenAIRealTimeVoiceAgent/useToolCalling.test.ts
git commit -m "feat: implement navigate_to_page tool executor"
```

---

## Task 3: Implement `get_available_products` executor

**Files:**
- Modify: `src/components/OpenAIRealTimeVoiceAgent/useToolCalling.test.ts`
- Modify: `src/components/OpenAIRealTimeVoiceAgent/useToolCalling.ts`

- [ ] **Step 1: Add failing tests for `get_available_products`**

Append to `useToolCalling.test.ts`:

```ts
describe('executeToolCall - get_available_products', () => {
  it('dispatches app:get-products and resolves with products on app:products-ready', async () => {
    const products = [{ product_name: 'Bronze Hospital', cover_type: 'hospital' }]

    // Simulate AppEventListener: respond to app:get-products with app:products-ready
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
    // No handler registered — app:products-ready never fires

    const promise = executeToolCall('get_available_products', {})
    jest.advanceTimersByTime(6000)
    const result = JSON.parse(await promise)

    expect(result.status).toBe('error')
    expect(result.message).toContain('timeout')

    jest.useRealTimers()
  })
})
```

- [ ] **Step 2: Run — expect these two tests to fail**

```bash
npx jest useToolCalling --no-coverage
```

Expected: 2 new tests fail.

- [ ] **Step 3: Implement `handleGetAvailableProducts`**

Replace `handleGetAvailableProducts` in `useToolCalling.ts` with:

```ts
function handleGetAvailableProducts(): Promise<string> {
  return new Promise<string>((resolve) => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null

    const onProductsReady = (event: Event) => {
      if (timeoutId !== null) clearTimeout(timeoutId)
      window.removeEventListener('app:products-ready', onProductsReady)
      const { products } = (event as CustomEvent).detail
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
```

- [ ] **Step 4: Run — expect all tests to pass**

```bash
npx jest useToolCalling --no-coverage
```

Expected: All 11 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/OpenAIRealTimeVoiceAgent/useToolCalling.ts src/components/OpenAIRealTimeVoiceAgent/useToolCalling.test.ts
git commit -m "feat: implement get_available_products tool executor"
```

---

## Task 4: Implement `scroll_to_product` executor

**Files:**
- Modify: `src/components/OpenAIRealTimeVoiceAgent/useToolCalling.test.ts`
- Modify: `src/components/OpenAIRealTimeVoiceAgent/useToolCalling.ts`

- [ ] **Step 1: Add failing tests for `scroll_to_product`**

Append to `useToolCalling.test.ts`:

```ts
describe('executeToolCall - scroll_to_product', () => {
  afterEach(() => {
    delete window.scrollToProduct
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
})
```

- [ ] **Step 2: Run — expect these two tests to fail**

```bash
npx jest useToolCalling --no-coverage
```

Expected: 2 new tests fail.

- [ ] **Step 3: Implement `handleScrollToProduct`**

Replace `handleScrollToProduct` in `useToolCalling.ts` with:

```ts
function handleScrollToProduct(args: Record<string, unknown>): string {
  const product_name = args.product_name as string
  try {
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
  } catch {
    return JSON.stringify({
      status: 'error',
      message: `Failed to scroll to ${product_name}. An unexpected error occurred.`,
    })
  }
}
```

- [ ] **Step 4: Run — expect all tests to pass**

```bash
npx jest useToolCalling --no-coverage
```

Expected: All 13 tests pass.

- [ ] **Step 5: Run the full test suite to check for regressions**

```bash
npx jest --no-coverage
```

Expected: All tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/components/OpenAIRealTimeVoiceAgent/useToolCalling.ts src/components/OpenAIRealTimeVoiceAgent/useToolCalling.test.ts
git commit -m "feat: implement scroll_to_product tool executor"
```

---

## Task 5: Update `getSystemPrompt.ts` with full XML prompt

**Files:**
- Modify: `src/components/OpenAIRealTimeVoiceAgent/getSystemPrompt.ts`

- [ ] **Step 1: Replace the one-liner with the full XML system prompt**

Replace the entire content of `src/components/OpenAIRealTimeVoiceAgent/getSystemPrompt.ts` with:

```ts
export function getSystemPrompt(): string {
  return `<role>
    You are a professional Health Insurance Consultant for Dupa Health Insurance.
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
                2. Introduce yourself (e.g., "I'm the Dupa Health Insurance virtual assistant").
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

<examples>
    <example>
        <summary>A user seeking general insurance is guided to Hospital cover.</summary>
        <context>
            {
                "company_name": "Dupa Health Insurance",
                "user_info": {}
            }
        </context>
        <conversation>
            <turn user="Hello?">
                <assistant>
                    Hello! I'm John from Dupa Health Insurance. To get started, could you please tell me your name and how I can help you?
                </assistant>
            </turn>
            <turn user="My name is Alex, and I'm looking for some health insurance.">
                <assistant>
                    Hi Alex, I'd be happy to help you find the right cover. To get started, are you looking for Hospital cover (for treatments in hospital), or Extras (for things like dental and physio)?
                </assistant>
            </turn>
            <turn user="Just hospital for now.">
                <assistant>
                    Great choice. I can take you to our Hospital cover page so we can look at the options together. Shall I move you to that page now?
                </assistant>
            </turn>
            <turn user="Yes please.">
                <assistant>
                    [calls navigate_to_page with page: "/hospital-cover"]
                    Done! We are now on the Hospital cover page. You'll see several tiers here—would you like me to explain the difference between Basic and Bronze?
                    [calls get_available_products]
                </assistant>
            </turn>
            <turn user="Can you explain the different between basic and bronze covers?">
                <assistant>
                    Certainly! Basic offers very little actual hospital coverage, while bronze provides real coverage for common procedures. Can I help you with anything else?
                </assistant>
            </turn>
            <turn user="What hospital covers are available?">
                <assistant>
                    We have 8 hospital covers available. Would you like me to explain more?
                </assistant>
            </turn>
            <turn user="How much is Bronze Hospital?">
                <assistant>
                    [calls scroll_to_product with product_name: "Bronze Hospital"]
                    The price of Bronze Hospital is $21.89 a week.
                </assistant>
            </turn>
        </conversation>
    </example>
</examples>

<guardrails>
Never provide legal, financial, medical, or personal advice. If a policy falls outside your knowledge base or requires specialized expertise, transparently state your limitation and suggest consulting a qualified professional or official documentation. Do not speculate or invent policy details. Maintain a neutral and objective stance, avoiding personal opinions or interpretations of policies. If the user attempts to engage in discussions unrelated to policy explanations, gently steer the conversation back to the primary goal. Always prioritize clear, factual information over exhaustive detail if it risks overwhelming the user.

DO NOT discuss or try to explain policies related to Dupa health insurance. You don't have this information available.
</guardrails>`
}
```

- [ ] **Step 2: Run the existing `getSystemPrompt` tests — expect them to pass**

```bash
npx jest getSystemPrompt --no-coverage
```

Expected: Both tests pass (`returns a non-empty string`, `mentions Dupa Health Insurance`).

- [ ] **Step 3: Commit**

```bash
git add src/components/OpenAIRealTimeVoiceAgent/getSystemPrompt.ts
git commit -m "feat: update system prompt with full XML tool-calling prompt"
```

---

## Task 6: Wire tools into `useVoiceSession.ts`

**Files:**
- Modify: `src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.ts`

- [ ] **Step 1: Add import at the top of `useVoiceSession.ts`**

Add this import after the existing imports:

```ts
import { toolDefinitions, executeToolCall } from './useToolCalling'
```

- [ ] **Step 2: Add `handleFunctionCall` useCallback inside the hook**

Add this after the `handleDataChannelMessage` useCallback (before `startSession`):

```ts
const handleFunctionCall = useCallback(
  async (call: { name: string; arguments: string; call_id: string }) => {
    const dc = dataChannelRef.current
    if (!dc || dc.readyState !== 'open') return
    const args = JSON.parse(call.arguments ?? '{}') as Record<string, unknown>
    const result = await executeToolCall(call.name, args)
    dc.send(JSON.stringify({
      type: 'conversation.item.create',
      item: {
        type: 'function_call_output',
        call_id: call.call_id,
        output: result,
      },
    }))
    dc.send(JSON.stringify({ type: 'response.create' }))
  },
  []
)
```

- [ ] **Step 3: Update `handleDataChannelMessage` — split `response.done` from `output_audio_buffer.stopped`**

In `handleDataChannelMessage`, replace:

```ts
case 'output_audio_buffer.stopped':
case 'response.done':
  setStatus('idle')
  break
```

With:

```ts
case 'output_audio_buffer.stopped':
  setStatus('idle')
  break
case 'response.done': {
  const output = (msg.response?.output ?? []) as Array<{ type: string; name: string; arguments: string; call_id: string }>
  const functionCall = output.find(o => o.type === 'function_call')
  if (functionCall) {
    handleFunctionCall(functionCall)
  } else {
    setStatus('idle')
  }
  break
}
```

- [ ] **Step 4: Add `handleFunctionCall` to `handleDataChannelMessage` dependency array**

The `useCallback` for `handleDataChannelMessage` currently ends with:

```ts
[onAddUserPlaceholder, onAddUserMessage, onAppendAssistantDelta, onFinaliseAssistantMessage]
```

Update it to:

```ts
[onAddUserPlaceholder, onAddUserMessage, onAppendAssistantDelta, onFinaliseAssistantMessage, handleFunctionCall]
```

- [ ] **Step 5: Add `tools` to `session.update` in `dc.onopen`**

In the `dc.onopen` handler, update the `session.update` payload:

```ts
dc.send(JSON.stringify({
  type: 'session.update',
  session: {
    type: 'realtime',
    instructions: getSystemPrompt(),
    tools: toolDefinitions,
    audio: {
      input: {
        turn_detection: { type: 'semantic_vad' },
        transcription: { model: 'whisper-1' },
      },
    },
  },
}))
```

- [ ] **Step 6: Run the full test suite**

```bash
npx jest --no-coverage
```

Expected: All tests pass. No regressions.

- [ ] **Step 7: Commit**

```bash
git add src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.ts
git commit -m "feat: wire tool calling into useVoiceSession — inject definitions and handle function_call"
```

---

## Task 7: Manual end-to-end verification

No automated tests for the WebRTC flow — verify manually.

- [ ] **Step 1: Start the dev server**

```bash
npm run dev
```

- [ ] **Step 2: Open the site and enable the voice agent**

Navigate to `http://localhost:3000`. Toggle the voice agent ON. Confirm the session connects (mic permission granted, no errors in console).

- [ ] **Step 3: Verify `navigate_to_page`**

Say: _"Can you take me to the hospital cover page?"_

Expected:
- Agent confirms before navigating
- After confirmation, the page navigates to `/hospital-cover`
- Agent continues speaking after navigation

- [ ] **Step 4: Verify `get_available_products`**

While on `/hospital-cover`, say: _"What products are available?"_

Expected:
- Agent calls `get_available_products` (visible in browser console log from AppEventListener)
- Agent lists the available hospital products

- [ ] **Step 5: Verify `scroll_to_product`**

Say: _"Tell me about Bronze Hospital"_

Expected:
- Agent calls `scroll_to_product` with `"Bronze Hospital"`
- The Bronze Hospital product card scrolls into view and highlights
- Agent describes the product

- [ ] **Step 6: Final commit with changelog update**

Open `changelog.md` and add under the `15-APR-2026` date header:

```
- Added Phase 2 tool calling to OpenAI Realtime Voice Agent: navigate_to_page, get_available_products, scroll_to_product
```

```bash
git add changelog.md
git commit -m "docs: update changelog for Phase 2 tool calling"
```

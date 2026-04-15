# OpenAI Realtime Voice Agent — Phase 2: Tool Calling

**Date:** 15-Apr-2026
**Status:** Approved
**Branch:** feature/openai-realtime-voice-agent

---

## Overview

Phase 2 adds client-side tool calling to the OpenAI Realtime Voice Agent. The three tools mirror the existing ElevenLabs implementation exactly — `navigate_to_page`, `get_available_products`, and `scroll_to_product` — using the same `app:navigate` / `app:get-products` / `app:products-ready` window event bus that `AppEventListener` already handles.

No files outside `src/components/OpenAIRealTimeVoiceAgent/` are changed.

---

## File Changes

```
src/components/OpenAIRealTimeVoiceAgent/
  useToolCalling.ts      NEW — tool definitions + executors
  useVoiceSession.ts     MODIFIED — injects tools into session.update, handles function_call
  getSystemPrompt.ts     MODIFIED — full XML system prompt with tool instructions
  index.tsx              unchanged
  useTranscript.ts       unchanged
  types.ts               unchanged
```

---

## `useToolCalling.ts` (new)

Two named exports. No React imports — plain TypeScript only.

### `toolDefinitions`

A static array of tool definition objects in OpenAI JSON Schema format, passed directly into `session.update`:

```ts
export const toolDefinitions = [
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
    parameters: { type: 'object', properties: {} },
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
```

### `executeToolCall(name, args)`

Async function. Switches on `name`, executes the matching handler, returns a JSON result string. Each handler mirrors the ElevenLabs implementation:

| Tool | Action | Returns |
|---|---|---|
| `navigate_to_page` | dispatches `app:navigate` window event | `{ status, current_path, message, suggested_next_action? }` |
| `get_available_products` | dispatches `app:get-products`, awaits `app:products-ready` (5s timeout) | `{ status, message, products }` or `{ status: 'error', message }` |
| `scroll_to_product` | calls `window.scrollToProduct(product_name)` | `{ status, message }` |

---

## `useVoiceSession.ts` (modified)

### Tool injection in `session.update`

```ts
import { toolDefinitions, executeToolCall } from './useToolCalling'

// inside dc.onopen:
dc.send(JSON.stringify({
  type: 'session.update',
  session: {
    type: 'realtime',
    instructions: getSystemPrompt(),
    tools: toolDefinitions,
    // ...existing audio config
  },
}))
```

### Tool call handling in `response.done`

```ts
case 'response.done': {
  const output = msg.response?.output ?? []
  const functionCall = output.find((o: any) => o.type === 'function_call')

  if (functionCall) {
    // Keep status as 'thinking' — model will speak again after tool result
    const args = JSON.parse(functionCall.arguments ?? '{}')
    const result = await executeToolCall(functionCall.name, args)

    dc.send(JSON.stringify({
      type: 'conversation.item.create',
      item: {
        type: 'function_call_output',
        call_id: functionCall.call_id,
        output: result,
      },
    }))
    dc.send(JSON.stringify({ type: 'response.create' }))
  } else {
    setStatus('idle')
  }
  break
}
```

**Status behaviour:** `response.done` only sets status to `'idle'` when there is no function call in the output. During tool execution the status stays `'thinking'`, avoiding a false idle flash between the tool call and the model's spoken reply.

---

## `getSystemPrompt.ts` (modified)

The current one-liner is replaced with the full XML system prompt. The prompt is based on the working ElevenLabs system prompt with two corrections applied:

1. `"I'm the ACME virtual assistant"` → `"I'm the Dupa Health Insurance virtual assistant"` (persona step)
2. Example `navigate_to_page` argument changed from `"hospital_products"` → `"/hospital-cover"` and `"extras_products"` → `"/extras-cover"` to match actual path values

The prompt structure (role, persona, constraints, product_offerings, tools, taskflow, examples, guardrails) is otherwise preserved exactly.

---

## Tool Call Data Flow

```
Model decides to call a tool
        │
        ▼
response.done fires on data channel
  output[*].type === 'function_call'
  → name, arguments (JSON string), call_id
        │
        ▼
useVoiceSession calls executeToolCall(name, args)
        │
        ▼
useToolCalling dispatches window event / calls window.scrollToProduct
AppEventListener responds (for navigate / get-products)
Tool resolves with result JSON string
        │
        ▼
dc.send: conversation.item.create { type: 'function_call_output', call_id, output: result }
dc.send: response.create
        │
        ▼
Model continues — second response.done fires → status set to 'idle'
```

---

## Testing

### `useToolCalling.ts` — new unit tests

- `toolDefinitions` contains exactly three tools with correct names and valid JSON Schema shape
- `executeToolCall('navigate_to_page', { page })` — mock `window.dispatchEvent`; assert `app:navigate` event dispatched with correct path; assert returned JSON has `status: 'success'`
- `executeToolCall('get_available_products')` — mock `window.addEventListener` / `dispatchEvent` to simulate `app:products-ready` response; assert resolved value contains products
- `executeToolCall('get_available_products')` timeout path — do not dispatch `app:products-ready`; assert resolves with `status: 'error'` after timeout
- `executeToolCall('scroll_to_product', { product_name })` — mock `window.scrollToProduct`; assert it is called with correct name; assert `status: 'success'`
- `executeToolCall('scroll_to_product', ...)` when `window.scrollToProduct` is undefined — assert `status: 'error'`

### `getSystemPrompt.ts` — no change to existing test

Existing test (non-empty string check) is sufficient. Prompt content changes frequently and should not be test-gated.

### `useVoiceSession.ts` — no new unit tests

The tool dispatch logic is thin glue. Covered by manual WebRTC integration testing.

---

## Out of Scope

- No new API routes
- No changes to `AppEventListener.tsx`, `ElevenLabsWidget.tsx`, or any file outside the component folder
- No new tools beyond the three specified
- No push-to-talk or VAD changes

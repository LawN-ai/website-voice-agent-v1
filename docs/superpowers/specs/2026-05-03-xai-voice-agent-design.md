# XAIRealTimeVoiceAgent — Design Spec

**Date:** 2026-05-03  
**Status:** Approved

---

## Overview

Build a new voice agent component `XAIRealTimeVoiceAgent` using xAI's `grok-voice-think-fast-1.0` model. The agent connects directly from the browser to xAI's WebSocket realtime API using ephemeral tokens for authentication. It matches the features, behaviour, and structure of the existing `OpenAIRealTimeVoiceAgent` and `GeminiLiveVoiceAgent` components, including Langfuse observability tracing.

---

## Architecture

**Connection pattern:** Direct browser WebSocket (Option A).  
The browser connects directly to `wss://api.x.ai/v1/realtime?model=grok-voice-think-fast-1.0` using an ephemeral token passed via the `sec-websocket-protocol` header (`xai-client-secret.<token>`). No server relay is required.

**Hook pattern:** Mirrors the Gemini agent structure — separate hooks for session, transcript, tool calling, and audio queue.

---

## File Structure

```
src/
├── components/
│   └── XAIRealTimeVoiceAgent/
│       ├── index.tsx                  — UI panel component
│       ├── types.ts                   — AgentStatus, TranscriptMessage types
│       ├── useXAIVoiceSession.ts      — WebSocket connection, mic capture, event handling
│       ├── useXAITranscript.ts        — transcript state management
│       ├── useXAIToolCalling.ts       — tool definitions and execution (3 tools)
│       ├── useXAIAudioQueue.ts        — PCM16 24kHz audio playback queue
│       └── getXAISystemPrompt.ts      — system prompt (same as existing agents)
└── app/
    └── api/
        └── xai-ephemeral-token/
            └── route.ts               — POST endpoint to generate ephemeral token
```

**`layout.tsx` change:** Add `{process.env.ENABLE_XAI_VOICE_AGENT === 'true' && <XAIRealTimeVoiceAgent />}` after the Gemini agent line.

---

## Environment Variables

| Variable | Location | Purpose |
|---|---|---|
| `XAI_API_KEY` | Server-side only | Authenticates server call to xAI token endpoint |
| `XAI_REALTIME_MODEL` | Server-side only | Model name, e.g. `grok-voice-think-fast-1.0` |
| `ENABLE_XAI_VOICE_AGENT` | Server-side | Set to `'true'` to mount the widget in `layout.tsx` |

---

## Data Flow

### Session Startup

1. Browser calls `POST /api/xai-ephemeral-token`
2. API route calls `POST https://api.x.ai/v1/realtime/client_secrets` with body `{ expires_after: { seconds: 300 } }` using `XAI_API_KEY`
3. API route returns `{ token: string }`
4. Browser opens WebSocket: `new WebSocket('wss://api.x.ai/v1/realtime?model=${model}', ['xai-client-secret.<token>'])`
5. On `ws.onopen`: send `session.update` (voice: `eve`, instructions, `server_vad`, tools array)
6. Start mic: `getUserMedia` → `AudioContext({ sampleRate: 24000 })` → `ScriptProcessorNode(4096)` → encode float32→int16→base64 → send `input_audio_buffer.append`

### Inbound Event Handling

| xAI event | Action |
|---|---|
| `session.created` | `setIsConnected(true)`, `setStatus('idle')` |
| `input_audio_buffer.speech_started` | `setStatus('listening')`, `audioQueue.interrupt()` (barge-in), add user placeholder |
| `response.created` | `setStatus('thinking')` |
| `response.output_audio.delta` | `audioQueue.enqueue(delta)`, `setStatus('speaking')` |
| `response.output_audio_transcript.delta` | `onAppendAssistantDelta(itemId, delta)` |
| `response.output_audio_transcript.done` | `onFinaliseAssistantMessage(itemId)`, `logAssistantOutput` |
| `conversation.item.added` | if user message → `onAddUserMessage(itemId, text)`, `logUserInput` |
| `response.function_call_arguments.done` | execute tool → `conversation.item.create` (function_call_output) → `response.create` |
| `response.done` | if no pending tool call → `setStatus('idle')` |

### Text Message Send

```
conversation.item.create { role: user, content: [{ type: input_text, text }] }
response.create
```

### Session Teardown

Stop `ScriptProcessorNode` and `AudioContext`, stop mic stream tracks, close WebSocket, call `audioQueue.interrupt()`, reset all state and transcript.

---

## Component Details

### `useXAIVoiceSession.ts`

**Props:** `onAddUserMessage`, `onAppendAssistantDelta`, `onFinaliseAssistantMessage`, `onClearTranscript`  
**Returns:** `{ isConnected, status, error, startSession, endSession, sendTextMessage }`

Refs held: `wsRef`, `micStreamRef`, `micContextRef`, `processorRef`, `assistantIdRef`, `assistantTextRef`

Function call flow:
1. Receive `response.function_call_arguments.done` with `{ name, arguments, call_id }`
2. `setStatus('thinking')`
3. `executeToolCall(name, args)` → `logToolCall`
4. Send `conversation.item.create` with `function_call_output`
5. Send `response.create`

All three tools in this agent are single-call only, so each `response.function_call_arguments.done` is handled independently.

### `useXAIAudioQueue.ts`

Identical logic to `GeminiLiveVoiceAgent/useAudioQueue.ts`:
- `AudioContext({ sampleRate: 24000 })`
- Decode base64 → `Uint8Array` → `Int16Array` → `Float32Array`
- Schedule `AudioBufferSourceNode` gaplessly using `nextStartTime`
- `interrupt()` stops all scheduled nodes and resets `nextStartTime`

### `useXAITranscript.ts`

Identical logic to existing `useTranscript.ts` hooks — state array of `TranscriptMessage`, with `addUserPlaceholder`, `addUserMessage`, `appendAssistantDelta`, `finaliseAssistantMessage`, `clear`.

### `useXAIToolCalling.ts`

Same three tools as `OpenAIRealTimeVoiceAgent/useToolCalling.ts`:
- `navigate_to_page`
- `get_available_products`
- `scroll_to_product`

Exports `toolDefinitions` (array) and `executeToolCall(name, args)`.

### `getXAISystemPrompt.ts`

Same prompt as the existing agents (ABC Health Insurance consultant persona, conversation protocol, tools section, taskflow, guardrails).

### `xai-ephemeral-token/route.ts`

```
POST /api/xai-ephemeral-token
→ fetch POST https://api.x.ai/v1/realtime/client_secrets
  headers: { Authorization: Bearer XAI_API_KEY, Content-Type: application/json }
  body: { expires_after: { seconds: 300 } }
→ return { token } to browser
```

Validates `XAI_API_KEY` and `XAI_REALTIME_MODEL` env vars before calling upstream.

---

## UI

### Collapsed state

Circular FAB, `fixed bottom-64 right-6 z-50`, `w-14 h-14`, `bg-[#111827]`, `border-2 border-white`, `Zap` icon (`lucide-react`), `text-[#f9fafb]`.

### Expanded state

Panel: `fixed bottom-64 right-6 z-50 w-[300px] h-[420px]`, `bg-[#111827]`, `border border-[#e5e7eb]`, `rounded-2xl shadow-2xl`.

- **Header:** "XAI Assistant", collapse button (`ChevronDown`)
- **Transcript area:** scrollable, `MessageBubble` components (same as existing agents), empty state text
- **Status indicator:** white pulse dot (`bg-white animate-pulse`) + label
- **Error display:** red text below status
- **Controls:** Voice toggle button (active: `bg-white text-[#111827]`, inactive: `bg-[#1f2937] text-[#9ca3af]`) + text input + send button (active: `bg-white`, inactive dimmed)

`data-component="XAIRealTimeVoiceAgent"` on both the FAB and the expanded panel root.

---

## Langfuse Tracing

Uses `useLangfuseTrace()` hook, identical to existing agents:
- `initSession()` — called after ephemeral token fetch succeeds
- `logUserInput(text)` — called on `conversation.item.added` (user message)
- `logAssistantOutput(text)` — called on `response.output_audio_transcript.done`
- `logToolCall(name, args, result)` — called after each tool execution

---

## Testing

Each hook and the route gets a co-located `*.test.ts` file matching the pattern of existing agents:
- `useXAIVoiceSession.test.ts`
- `useXAITranscript.test.ts`
- `useXAIToolCalling.test.ts`
- `useXAIAudioQueue.test.ts`
- `getXAISystemPrompt.test.ts`
- `index.test.tsx`
- `xai-ephemeral-token/route.test.ts`

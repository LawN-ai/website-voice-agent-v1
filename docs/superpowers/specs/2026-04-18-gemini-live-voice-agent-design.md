# Gemini Live Voice Agent — Design Spec
**Date:** 2026-04-18  
**Status:** Approved

---

## Overview

Build a `GeminiLiveVoiceAgent` React component that mirrors the existing `OpenAIRealTimeVoiceAgent` in features and UI, powered by the Gemini Live API (`gemini-3.1-flash-live-preview`) via the `@google/genai` JS SDK. The component is completely independent — no shared imports with the OpenAI agent. Files that duplicate OpenAI logic are copied and renamed within the new folder.

---

## File Structure

```
src/components/GeminiLiveVoiceAgent/
  index.tsx                ← UI component (green accent, dark panel)
  types.ts                 ← AgentStatus + TranscriptMessage types (standalone copy)
  useTranscript.ts         ← Transcript state management (standalone copy)
  useToolCalling.ts        ← Tool definitions + executeToolCall (standalone copy)
  getSystemPrompt.ts       ← System prompt string (standalone copy)
  useAudioQueue.ts         ← NEW: Web AudioContext PCM playback queue
  useGeminiLiveSession.ts  ← NEW: @google/genai WebSocket session hook

src/app/api/gemini-ephemeral-token/
  route.ts                 ← Server route: mints ephemeral token via GEMINI_API_KEY
```

---

## Environment Variables

Added to `.env.local` and `.env.example`:

```
ENABLE_GEMINI_VOICE_AGENT=true
GEMINI_API_KEY=...
GEMINI_LIVE_MODEL=gemini-3.1-flash-live-preview
```

`layout.tsx` renders the component conditionally:
```tsx
{process.env.ENABLE_GEMINI_VOICE_AGENT === 'true' && <GeminiLiveVoiceAgent />}
```

---

## Section 1 — Types (`types.ts`)

Standalone copy of the OpenAI `types.ts`. No changes to the type shapes:

```ts
export type AgentStatus = 'idle' | 'listening' | 'thinking' | 'speaking'

export interface TranscriptMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  pending?: boolean
}
```

---

## Section 2 — Transcript Hook (`useTranscript.ts`)

Standalone copy of the OpenAI `useTranscript.ts`. Identical logic:
- `addUserPlaceholder(id)` — adds a pending user bubble
- `addUserMessage(id, text)` — fills or creates a user bubble
- `appendAssistantDelta(id, delta)` — streams assistant text into a bubble
- `finaliseAssistantMessage(id)` — no-op (streaming is final-on-done)
- `clear()` — resets all messages

---

## Section 3 — Tool Calling (`useToolCalling.ts`)

Standalone copy of the OpenAI `useToolCalling.ts`. Same three tools:

| Tool | Description |
|---|---|
| `navigate_to_page` | Dispatches `app:navigate` custom event with `path` |
| `get_available_products` | Listens for `app:products-ready` via custom event |
| `scroll_to_product` | Calls `window.scrollToProduct(name)` |

`executeToolCall(name, args)` returns `Promise<string>` (JSON result). No changes to tool logic.

**Gemini tool definition format** differs from OpenAI. OpenAI uses:
```ts
{ type: 'function', name, description, parameters }
```
Gemini uses:
```ts
{ functionDeclarations: [{ name, description, parameters }] }
```
`useToolCalling.ts` exposes both `toolDefinitions` (Gemini format) and `executeToolCall`. The Gemini-format definitions are used when configuring the session.

---

## Section 4 — System Prompt (`getSystemPrompt.ts`)

Standalone copy of the OpenAI `getSystemPrompt.ts`. Identical prompt string — same persona, constraints, taskflow, tools, and guardrails.

---

## Section 5 — Audio Queue (`useAudioQueue.ts`)

New hook. Handles PCM audio output from the Gemini model.

**Why needed:** Gemini delivers audio as base64-encoded raw PCM chunks (24kHz, 16-bit, little-endian) via WebSocket messages. There is no automatic playback — the developer must decode and schedule audio manually using the Web Audio API.

**Interface:**
```ts
interface UseAudioQueueReturn {
  enqueue: (base64pcm: string) => void
  interrupt: () => void
}
```

**Implementation:**
- Lazily initialises a shared `AudioContext` on first `enqueue` call (satisfies browser autoplay policy — must be triggered by user gesture, which the mic toggle provides)
- Maintains a `nextStartTime` cursor — each chunk is scheduled to play immediately after the previous one, creating seamless audio
- `enqueue(base64pcm)`:
  1. Decode base64 → `Uint8Array`
  2. Interpret as 16-bit signed PCM → convert to Float32 (divide by 32768)
  3. Create `AudioBuffer` at 24kHz, fill with Float32 data
  4. Create `AudioBufferSourceNode`, connect to `AudioContext.destination`
  5. Schedule at `Math.max(nextStartTime, AudioContext.currentTime)`
  6. Advance `nextStartTime` by buffer duration
- `interrupt()`: sets `nextStartTime = AudioContext.currentTime` effectively cancelling all future-scheduled audio (already-playing chunk drains naturally within ~20ms — acceptable)

---

## Section 6 — Session Hook (`useGeminiLiveSession.ts`)

New hook. Replaces `useVoiceSession`. Same return interface as the OpenAI hook:

```ts
interface UseGeminiLiveSessionReturn {
  isConnected: boolean
  status: AgentStatus
  error: string | null
  startSession: () => Promise<void>
  endSession: () => void
  sendTextMessage: (text: string) => void
}
```

**`startSession` flow:**
1. `POST /api/gemini-ephemeral-token` → receive `{ name: "token-..." }`
2. `navigator.mediaDevices.getUserMedia({ audio: true })` → mic stream
3. `new GoogleGenAI({ apiKey: token.name })` (client-side; API key never exposed)
4. `ai.live.connect({ model, config, callbacks: { onopen, onmessage, onerror, onclose } })`
5. Session config:
   ```ts
   {
     responseModalities: ['AUDIO'],
     systemInstruction: { parts: [{ text: getSystemPrompt() }] },
     tools: [{ functionDeclarations: toolDefinitions }],
     inputAudioTranscription: {},
     outputAudioTranscription: {},
   }
   ```
6. On connect: capture mic audio via `ScriptProcessorNode` (4096 frame size), convert Float32 → Int16 PCM, base64-encode, send via `session.sendRealtimeInput({ audio: { data, mimeType: 'audio/pcm;rate=16000' } })`
7. Set `isConnected = true`, `status = 'idle'`

**`onmessage` handler:**

| Event content | Action |
|---|---|
| `serverContent.modelTurn.parts[].inlineData` | `audioQueue.enqueue(data)` → `status = 'speaking'` |
| `serverContent.outputTranscription.text` | `onAppendAssistantDelta(id, text)` |
| `serverContent.inputTranscription.text` | `onAddUserMessage(id, text)` |
| `serverContent.interrupted === true` | `audioQueue.interrupt()` → `status = 'idle'` |
| `serverContent.turnComplete === true` | `onFinaliseAssistantMessage(id)` → `status = 'idle'` |
| `toolCall.functionCalls[]` | `executeToolCall(name, args)` → `session.sendToolResponse(...)` |
| VAD speech start (via `realtimeInputConfig` event) | `status = 'listening'` |

**Status transitions:**
```
idle → listening (VAD detects speech)
listening → thinking (user stops, model starts responding)
thinking → speaking (first audio chunk arrives)
speaking → idle (turnComplete or interrupted)
```

**`endSession`:**
- Stop mic `ScriptProcessorNode` and disconnect
- Stop all mic tracks (`stream.getTracks().forEach(t => t.stop())`)
- `session.close()`
- `audioQueue.interrupt()`
- `setIsConnected(false)`, `setStatus('idle')`, `setError(null)`
- `onClearTranscript()`

**`sendTextMessage(text)`:**
- `onAddUserMessage(id, text)` (immediate UI update)
- `session.sendRealtimeInput({ text })`

---

## Section 7 — Ephemeral Token Route (`/api/gemini-ephemeral-token/route.ts`)

Server-side only. Uses `GEMINI_API_KEY` (never sent to browser).

```ts
POST /api/gemini-ephemeral-token
→ Response: { name: "token-value" }
```

Implementation:
1. Read `GEMINI_API_KEY` and `GEMINI_LIVE_MODEL` from `process.env`
2. `new GoogleGenAI({ apiKey })` (server-side)
3. `client.authTokens.create({ config: { uses: 1, expireTime: now+30min, newSessionExpireTime: now+1min } })`
4. Return `Response.json({ name: token.name })`

Uses `v1alpha` API version (required for ephemeral tokens).

---

## Section 8 — UI Component (`index.tsx`)

Standalone copy of the OpenAI `index.tsx`. Color substitutions only:

| Element | OpenAI value | Gemini value |
|---|---|---|
| Floating button border | `#f59e0b` | `oklch(0.58 0.12 155)` |
| Voice On button bg | `#f59e0b` | `oklch(0.58 0.12 155)` |
| Text input focus ring | `ring-[#f59e0b]` | `ring-[oklch(0.58_0.12_155)]` |
| Send button bg | `bg-[#f59e0b]` | `bg-[oklch(0.58_0.12_155)]` |
| Status dot | `bg-[#f59e0b]` | `bg-[oklch(0.58_0.12_155)]` |
| Send button hover | `hover:bg-[#d97706]` | `hover:bg-[oklch(0.50_0.12_155)]` |
| Header label | "AI Assistant" | "Gemini Assistant" |
| Floating button icon | `Bot` | `Sparkles` (lucide-react) |
| `data-component` | `OpenAIRealTimeVoiceAgent` | `GeminiLiveVoiceAgent` |

**Panel position:** `fixed bottom-44 right-6` (offset upward by 80px from the OpenAI widget's `bottom-24`) to avoid overlap when both agents are enabled simultaneously.

Imports `useGeminiLiveSession` and `useTranscript` from local files only.

---

## Section 9 — Known Limitations

| Limitation | Impact | Decision |
|---|---|---|
| Synchronous tool calls only (Gemini 3.1 Flash Live) | Conversation pauses during tool execution | Acceptable — same as current OpenAI behaviour |
| 15-min audio session limit | Session will disconnect after 15 min | No special handling needed for this use case |
| `AUDIO` modality only | Text display via transcription events — not a problem | Use `outputAudioTranscription` for assistant text |
| `ScriptProcessorNode` is deprecated | Works in all browsers but may show console warning | Acceptable; can migrate to AudioWorklet in a future iteration |
| No proactive audio / affective dialogue in Gemini 3.1 | Not features we're building | No action needed |

---

## Section 10 — Testing

Each new file gets a corresponding test file following the existing pattern:

| File | Test coverage |
|---|---|
| `useTranscript.ts` | Copied from OpenAI tests, renamed |
| `useToolCalling.ts` | Copied from OpenAI tests, renamed |
| `getSystemPrompt.ts` | Copied from OpenAI tests, renamed |
| `useAudioQueue.ts` | Unit tests: enqueue decodes + schedules, interrupt resets cursor |
| `useGeminiLiveSession.ts` | Unit tests: startSession error paths, sendTextMessage, endSession cleanup |
| `index.tsx` | Render tests: floating button, panel open/close, voice toggle label |
| `route.ts` | Missing env var returns 500; happy path returns token |

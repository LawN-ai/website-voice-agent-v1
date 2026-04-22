# Langfuse Observability for GeminiLiveVoiceAgent

**Date:** 2026-04-22  
**Branch:** feature/langfuse-observability  
**Status:** Approved

---

## Overview

Add AI observability to the `GeminiLiveVoiceAgent` using the Langfuse SDK. Each voice session is tracked as a Langfuse session. Within a session, each conversation turn produces a trace containing observations for the user input, assistant output, and any tool calls.

---

## Trace Structure

```
Langfuse Session (sessionId = UUID, generated on voice session start)
  └── Trace: "voice-turn" (traceId = UUID, generated per turn)
        ├── Event:      "user-input"        — fires on inputTranscription
        ├── Generation: "assistant-output"  — fires on turnComplete (full assembled text)
        └── Span:       "tool-call"         — fires per tool execution (name, args, result)
```

- A new `sessionId` is generated each time the user starts a voice session (`startSession()`).
- A new `turnTraceId` is generated when the first `inputTranscription` event fires for a new turn.
- The same `turnTraceId` is reused for the assistant output and any tool calls within that turn.
- Tool calls are logged as individual spans on the same trace, each with name, args, and result.

### Session & Trace Metadata

Every trace includes the following tags and metadata for filtering and identification in the Langfuse dashboard:

| Field | Type | Value | Source |
|---|---|---|---|
| `environment` | tag | `"local"` or `"production"` | `LANGFUSE_ENV` server-side env var |
| `agent_type` | tag | `"gemini-live-voice"` | `LANGFUSE_AGENT_TYPE` server-side env var |
| `model` | metadata | e.g. `"gemini-2.0-flash-live"` | `LANGFUSE_MODEL` server-side env var |

- All tag values are read server-side in the API route from `.env` — **never sent from the client**.
- The client payload contains only `type`, `sessionId`, `traceId`, and content fields.
- Tags can be updated by editing `.env` without any code changes.

---

## Architecture

### Client-side: `useLangfuseTrace.ts` (new hook)

Owns all Langfuse firing logic. Provides:

- `initSession()` — generates and stores `sessionId` UUID; called on `startSession()`
- `startTurn()` — generates and stores `turnTraceId` UUID; called when new `inputTranscription` arrives
- `logUserInput(text)` — fire-and-forget POST to `/api/langfuse/trace`
- `logAssistantOutput(text)` — fire-and-forget POST to `/api/langfuse/trace`
- `logToolCall(name, args, result)` — fire-and-forget POST to `/api/langfuse/trace`

All POST calls are fire-and-forget: no `await`, no `.catch()`, no error handling. The voice agent continues regardless of Langfuse availability.

### Integration: `useGeminiLiveSession.ts` (modified)

Calls the `useLangfuseTrace` hook at the correct lifecycle points:

| Event | Action |
|---|---|
| `startSession()` | `initSession()` |
| First `inputTranscription` per turn | `startTurn()` then `logUserInput(text)` |
| `turnComplete` | `logAssistantOutput(assembledText)` |
| Tool call executes + result returns | `logToolCall(name, args, result)` |

### Server-side: `/api/langfuse/trace/route.ts` (new)

Uses the **low-level `langfuse` Node.js SDK** (not OTel-based — no `langfuse-otel.ts` needed).

**Request payload (client → server):**
```ts
{
  type: 'user_input' | 'assistant_output' | 'tool_call'
  sessionId: string
  traceId: string
  text?: string                   // user_input, assistant_output
  toolName?: string               // tool_call
  args?: Record<string, unknown>  // tool_call
  result?: string                 // tool_call
}
```

Tags and metadata (`environment`, `agent_type`, `model`) are **never sent from the client**. The API route reads them directly from server-side env vars.

**Route behaviour:**
1. Read `LANGFUSE_ENV`, `LANGFUSE_AGENT_TYPE`, `LANGFUSE_MODEL` from `process.env`
2. Instantiate `new Langfuse({ secretKey, publicKey, host })`
3. Reference trace: `langfuse.trace({ id: traceId, sessionId, name: 'voice-turn', tags: [env, agentType], metadata: { model } })`
4. Append observation based on `type`:
   - `user_input` → `trace.event({ name: 'user-input', input: text })`
   - `assistant_output` → `trace.generation({ name: 'assistant-output', output: text, model })`
   - `tool_call` → `trace.span({ name: toolName, input: args, output: result })`
5. `await langfuse.flushAsync()` to ensure data is sent before the response closes
6. Return `Response('ok', { status: 200 })`

---

## Infrastructure Changes

### `package.json`
Add dependency: `langfuse`

### `next.config.ts`
Add `langfuse` to `serverExternalPackages` to prevent bundling issues in Next.js standalone mode (same pattern as the Azure deployment fix documented in the policy chat assistant project):

```ts
serverExternalPackages: ['langfuse']
```

### `.env.local`
```env
LANGFUSE_SECRET_KEY=sk-lf-...
LANGFUSE_PUBLIC_KEY=pk-lf-...
LANGFUSE_HOST=https://cloud.langfuse.com
LANGFUSE_ENV=local
LANGFUSE_AGENT_TYPE=gemini-live-voice
LANGFUSE_MODEL=gemini-2.0-flash-live
```

All vars are server-side only. Update `LANGFUSE_ENV` to `"production"` in the deployed environment config. `LANGFUSE_AGENT_TYPE` and `LANGFUSE_MODEL` can be updated without code changes.

---

## What Is Not in Scope

- User feedback / scoring (LangfuseWeb)
- Prompt management via Langfuse
- Cost/token tracking (Gemini Live does not expose token counts per turn)
- Error retry logic on the Langfuse API route
- Session metadata (user ID, page URL) — can be added later

---

## Files Affected

| File | Change |
|---|---|
| `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.ts` | New — client-side fire-and-forget hook |
| `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.ts` | Modified — call useLangfuseTrace at lifecycle points |
| `src/app/api/langfuse/trace/route.ts` | New — server-side Langfuse API route |
| `next.config.ts` | Modified — add `langfuse` to serverExternalPackages |
| `.env.local` | Modified — add Langfuse env vars |
| `package.json` | Modified — add `langfuse` dependency |

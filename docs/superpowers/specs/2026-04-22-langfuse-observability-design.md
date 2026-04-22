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
| `model` | metadata | e.g. `"gemini-2.0-flash-live-preview"` | `GEMINI_LIVE_MODEL` server-side env var (reused — no duplication) |

- All tag values are read server-side in the API route from `.env` — **never sent from the client**.
- The client payload contains only `type`, `sessionId`, `traceId`, and content fields.
- Tags can be updated by editing `.env` without any code changes.

---

## Architecture

### Client-side: `useLangfuseTrace.ts` (new hook)

Owns all Langfuse firing logic. Provides:

- `initSession()` — generates and stores `sessionId` UUID; called on `startSession()`
- `logUserInput(text)` — fire-and-forget POST to `/api/langfuse/trace`
- `logAssistantOutput(text)` — fire-and-forget POST to `/api/langfuse/trace`
- `logToolCall(name, args, result)` — fire-and-forget POST to `/api/langfuse/trace`

No `turnTraceId` is needed — each `startActiveObservation` call on the server creates its own OTel trace. All traces are linked in the Langfuse session view via the shared `sessionId`.

All POST calls are fire-and-forget: no `await`, no `.catch()`, no error handling. The voice agent continues regardless of Langfuse availability.

### Integration: `useGeminiLiveSession.ts` (modified)

Calls the `useLangfuseTrace` hook at the correct lifecycle points:

| Event | Action |
|---|---|
| `startSession()` | `initSession()` |
| `inputTranscription` fires | `logUserInput(text)` |
| `turnComplete` fires | `logAssistantOutput(assembledText)` |
| Tool call executes + result returns | `logToolCall(name, args, result)` |

### Server-side: `/api/langfuse/trace/route.ts` (new)

Uses **`@langfuse/tracing`** (OTel-based — the current Langfuse-recommended SDK for manual tracing). Initialised via the same `langfuse-otel.ts` singleton pattern documented in the policy chat assistant project, ensuring reliability in Next.js standalone builds.

**Request payload (client → server):**
```ts
{
  type: 'user_input' | 'assistant_output' | 'tool_call'
  sessionId: string
  text?: string                   // user_input, assistant_output
  toolName?: string               // tool_call
  args?: Record<string, unknown>  // tool_call
  result?: string                 // tool_call
}
```

Tags and metadata (`environment`, `agent_type`, `model`) are **never sent from the client**. The API route reads them directly from server-side env vars.

**Route behaviour:**
1. Import `langfuse-otel.ts` singleton (triggers OTel init at module load time)
2. Read `LANGFUSE_ENV`, `LANGFUSE_AGENT_TYPE`, `GEMINI_LIVE_MODEL` from `process.env`
3. Create observation using `startActiveObservation` with appropriate `asType`:
   - `user_input` → `startActiveObservation('user-input', span => span.update({ input: text, sessionId, tags, metadata }))`
   - `assistant_output` → `startActiveObservation('assistant-output', span => span.update({ output: text, sessionId, tags, metadata }), { asType: 'generation', model })`
   - `tool_call` → `startActiveObservation('tool-call', span => span.update({ input: args, output: result, sessionId, tags, metadata }), { asType: 'tool' })`
4. `await langfuseSpanProcessor.forceFlush()` to ensure spans are exported before the response closes
5. Return `Response('ok', { status: 200 })`

---

## Infrastructure Changes

### `package.json`
Add dependencies:
```
@langfuse/tracing
@langfuse/otel
@opentelemetry/sdk-node
@opentelemetry/sdk-trace-node
@opentelemetry/context-async-hooks
```

### `src/lib/langfuse-otel.ts` (new)
OTel initialisation singleton — same pattern as the policy chat assistant project:
- Creates `LangfuseSpanProcessor` with `exportMode: "immediate"`
- Creates `NodeTracerProvider` and calls `setLangfuseTracerProvider()`
- Registers `AsyncLocalStorageContextManager` explicitly (fixes v5 session ID propagation)
- Initialised at module load time — imported by the API route, not relying on `instrumentation.ts`

### `next.config.ts`
Add OTel and Langfuse packages to `serverExternalPackages` to prevent bundling issues in Next.js standalone mode:

```ts
serverExternalPackages: [
  '@langfuse/tracing',
  '@langfuse/otel',
  '@opentelemetry/sdk-node',
  '@opentelemetry/sdk-trace-node',
  '@opentelemetry/context-async-hooks',
]
```

### `.env.local`
```env
LANGFUSE_SECRET_KEY=sk-lf-...
LANGFUSE_PUBLIC_KEY=pk-lf-...
LANGFUSE_HOST=https://cloud.langfuse.com
LANGFUSE_ENV=local
LANGFUSE_AGENT_TYPE=gemini-live-voice

# GEMINI_LIVE_MODEL already exists in .env.local — reused as the model tag, no new var needed
```

All vars are server-side only. Update `LANGFUSE_ENV` to `"production"` in the deployed environment config. `LANGFUSE_AGENT_TYPE` can be updated without code changes. `GEMINI_LIVE_MODEL` already exists — no new var needed.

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
| `src/lib/langfuse-otel.ts` | New — OTel singleton (LangfuseSpanProcessor + AsyncLocalStorageContextManager) |
| `src/app/api/langfuse/trace/route.ts` | New — server-side Langfuse API route |
| `next.config.ts` | Modified — add OTel/Langfuse packages to serverExternalPackages |
| `.env.local` | Modified — add Langfuse env vars |
| `package.json` | Modified — add `langfuse` dependency |

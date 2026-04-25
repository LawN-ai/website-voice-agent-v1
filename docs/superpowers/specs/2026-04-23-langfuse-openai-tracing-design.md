# Langfuse Observability — OpenAI Realtime Voice Agent

**Date:** 2026-04-23
**Branch:** feature/langfuse-observability-openai
**Status:** Approved

---

## Overview

Extend the existing Langfuse observability integration (built for `GeminiLiveVoiceAgent`) to also cover `OpenAIRealTimeVoiceAgent`. The `/api/langfuse/trace` route and `langfuse-otel.ts` singleton are already agent-agnostic — no backend changes are needed. The work is:

1. Move `useLangfuseTrace` to a shared location (`src/lib/`)
2. Update the Gemini agent's import path
3. Wire the hook into `useVoiceSession.ts`

---

## Architecture

### Hook relocation

`useLangfuseTrace` is currently scoped to the Gemini component folder. Moving it to `src/lib/` makes it a shared library utility, consistent with `langfuse-otel.ts` already living there.

| Before | After |
|---|---|
| `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.ts` | `src/lib/useLangfuseTrace.ts` |
| `src/components/GeminiLiveVoiceAgent/useLangfuseTrace.test.ts` | `src/lib/useLangfuseTrace.test.ts` |

The hook's implementation and interface do not change.

The import in `useGeminiLiveSession.ts` is updated from the old path to `@/lib/useLangfuseTrace`.

---

## Tracing Events — OpenAI Agent

All tracing is wired into `useVoiceSession.ts`. No changes to the UI component (`index.tsx`).

| Trigger | Hook call | Notes |
|---|---|---|
| `startSession` — after token fetch succeeds | `initSession()` | Generates a new `sessionId` for the session |
| `conversation.item.input_audio_transcription.completed` | `logUserInput(msg.transcript)` | Voice input transcription |
| `sendTextMessage(text)` | `logUserInput(text)` | Text input from the user |
| `response.output_audio_transcript.delta` | accumulate into `assistantTextRef` | New `useRef<string>('')` in `useVoiceSession` |
| `response.output_audio_transcript.done` | `logAssistantOutput(assistantTextRef.current)` + reset ref | Logs full assembled response |
| `handleFunctionCall` — after `executeToolCall` resolves | `logToolCall(call.name, args, result)` | Logs tool name, input args, and result string |
| `endSession` | reset `assistantTextRef.current = ''` | Clears accumulated text on disconnect |

### Assistant text accumulation

The OpenAI agent streams assistant audio transcripts as deltas (`response.output_audio_transcript.delta`) and signals completion with `response.output_audio_transcript.done`. A `assistantTextRef = useRef<string>('')` accumulates the full text across deltas, mirroring the pattern used in `useGeminiLiveSession.ts`. The ref is reset on `done` and on `endSession`.

---

## Data Flow

```
User speaks / types
  → useVoiceSession detects event
  → logUserInput(text) via useLangfuseTrace
  → fire-and-forget POST /api/langfuse/trace { type: 'user_input', sessionId, text }
  → route.ts → propagateAttributes + startActiveObservation (asType: 'span')
  → Langfuse cloud

OpenAI streams assistant response
  → delta events accumulate in assistantTextRef
  → on done: logAssistantOutput(fullText)
  → fire-and-forget POST /api/langfuse/trace { type: 'assistant_output', sessionId, text }
  → route.ts → propagateAttributes + startActiveObservation (asType: 'generation')
  → Langfuse cloud

Tool executes
  → logToolCall(name, args, result)
  → fire-and-forget POST /api/langfuse/trace { type: 'tool_call', sessionId, toolName, args, result }
  → route.ts → propagateAttributes + startActiveObservation (asType: 'tool')
  → Langfuse cloud
```

---

## Files Changed

| File | Change |
|---|---|
| `src/lib/useLangfuseTrace.ts` | Moved from Gemini folder (no code changes) |
| `src/lib/useLangfuseTrace.test.ts` | Moved from Gemini folder (no code changes) |
| `src/components/GeminiLiveVoiceAgent/useGeminiLiveSession.ts` | Update import path only |
| `src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.ts` | Add `useLangfuseTrace` wiring |
| `src/components/OpenAIRealTimeVoiceAgent/useVoiceSession.test.ts` | Add Langfuse integration tests (TDD) |

**No changes to:**
- `src/app/api/langfuse/trace/route.ts`
- `src/app/api/langfuse/trace/route.test.ts`
- `src/lib/langfuse-otel.ts`
- `src/components/OpenAIRealTimeVoiceAgent/index.tsx`

---

## Testing

### Moved tests
`useLangfuseTrace.test.ts` moves with the hook — no test changes, only path.

### New tests in `useVoiceSession.test.ts`
Two integration tests added (TDD — written before wiring):

1. **`calls initSession when startSession succeeds`** — asserts `mockInitSession` is called after a successful token fetch
2. **`calls logUserInput when input transcription completes`** — fires the `conversation.item.input_audio_transcription.completed` data channel message and asserts `mockLogUserInput` is called with the transcript text

The mock pattern matches `useGeminiLiveSession.test.ts`:
```ts
jest.mock('@/lib/useLangfuseTrace', () => ({
  useLangfuseTrace: () => ({
    initSession: mockInitSession,
    logUserInput: mockLogUserInput,
    logAssistantOutput: mockLogAssistantOutput,
    logToolCall: mockLogToolCall,
  }),
}))
```

---

## Error Handling

All Langfuse calls are fire-and-forget (`void fetch(...).catch(() => {})`). A failure to trace never affects the voice session. This is unchanged from the Gemini implementation.

---

## Out of Scope

- Changes to the `/api/langfuse/trace` route
- UI changes to either voice agent component
- Adding new trace event types

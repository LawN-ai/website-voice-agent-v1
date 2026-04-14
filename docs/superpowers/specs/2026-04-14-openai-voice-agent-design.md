# OpenAI Realtime Voice Agent — Design Spec

**Date:** 14-Apr-2026  
**Status:** Approved  
**Phases:** Phase 1 (voice only), Phase 2 (tool calling)

---

## Overview

A self-contained, floating voice agent widget built as a Next.js client component using the OpenAI Realtime API over WebRTC. It sits alongside the existing ElevenLabsWidget — both are independently enabled/disabled via server-side environment flags.

The component is designed to be portable: copying the `OpenAIRealTimeVoiceAgent/` folder plus one API route is sufficient to reuse it in another project.

---

## Feature Flags

Both voice widgets are controlled by server-side environment variables (no `NEXT_PUBLIC_` prefix — read only in `layout.tsx`, a Server Component):

```env
ENABLE_ELEVENLABS_WIDGET=true
ENABLE_OPENAI_VOICE_AGENT=true
OPENAI_API_KEY=sk-...
OPENAI_REALTIME_MODEL=gpt-4o-realtime-preview-2024-12-17
```

When `ENABLE_OPENAI_VOICE_AGENT` is `false`, the component is not mounted — no JavaScript loaded, no API calls made. `OPENAI_API_KEY` is server-side only and never reaches the browser.

---

## File Structure

**Component folder** (self-contained):
```
src/components/OpenAIRealTimeVoiceAgent/
  index.tsx              # UI shell: collapsed icon ↔ expanded panel
  useVoiceSession.ts     # WebRTC lifecycle, ephemeral token, audio I/O
  useTranscript.ts       # Accumulates and manages transcript messages
  getSystemPrompt.ts     # Returns the system prompt string
  types.ts               # Shared TypeScript interfaces
```

**API route** (Next.js app directory):
```
src/app/api/openai-ephemeral-token/
  route.ts               # POST — calls OpenAI to generate ephemeral token server-side
```

**Layout mount point** (`src/app/layout.tsx`):
```tsx
{process.env.ENABLE_ELEVENLABS_WIDGET === 'true' && <ElevenLabsWidget />}
{process.env.ENABLE_OPENAI_VOICE_AGENT === 'true' && <OpenAIRealTimeVoiceAgent />}
```

---

## UI / UX

### Position & Default State
- Fixed, bottom-right corner, `z-50`, floats above all page content
- Default: near-black circular icon with amber ring
- Click to expand the chat panel

### Expanded Panel (Compact Bubble)
- ~300px wide, ~420px tall on desktop
- Near-full-width on mobile (bottom sheet style)
- Structure:
  ```
  ┌─────────────────────────────┐
  │ AI Assistant          [ ⌄ ] │  header: title + collapse button
  ├─────────────────────────────┤
  │                             │
  │  [agent bubble] Hello...    │
  │  [user bubble]  Tell me...  │  scrollable transcript
  │  [agent bubble] Sure...     │  latest message always visible
  │                             │
  ├─────────────────────────────┤
  │ [🎤 toggle ON/OFF]          │  amber when active
  │ ● Agent is speaking...      │  status indicator (hidden when idle)
  ├─────────────────────────────┤
  │ [  Type a message...  ] [↑] │  text input + send
  └─────────────────────────────┘
  ```

### Colour Palette
- Background: near-black (`#111827`)
- Panel border: dark gray (`#374151`)
- Amber accents (`#f59e0b`) on active mic, send button, status dots
- User bubbles: dark gray (`#374151`)
- Agent bubbles: slightly darker (`#1f2937`)
- Text: near-white (`#f9fafb` / `#9ca3af` for muted)

### Session Lifecycle
1. Panel opens → no session yet, transcript empty
2. Voice toggled **ON** → microphone permission requested → WebRTC session starts → agent sends greeting
3. Conversation flows; transcript auto-scrolls to latest message
4. Status indicator cycles: `● Listening` / `● Thinking` / `● Speaking` / hidden when idle
5. Voice toggled **OFF** → session ends, transcript cleared, panel stays open (empty)
6. Panel collapse button → returns to icon; session unaffected if active

### Text Input
Sends a text message into the active session via the WebRTC data channel. Requires an active session (voice ON). When no session is active, the input and send button are visually disabled (reduced opacity, `cursor-not-allowed`).

---

## Technical Architecture

### Ephemeral Token (`useVoiceSession.ts` + `route.ts`)
- On voice toggle ON: `POST /api/openai-ephemeral-token`
- Server route uses `OPENAI_API_KEY` to call OpenAI's session endpoint
- Returns short-lived client token — not stored beyond the hook's lifecycle
- Token used once to authenticate the WebRTC handshake

### WebRTC Connection (`useVoiceSession.ts`)
1. `getUserMedia({ audio: true })` — request microphone
2. Create `RTCPeerConnection`, add local audio track
3. Remote audio track → `<audio>` element (agent speech plays back)
4. Create data channel `"oai-events"` for event/transcript messages
5. Create SDP offer → `POST` to OpenAI Realtime API with ephemeral token
6. Set remote SDP answer → ICE completes → audio flows bidirectionally

### System Prompt (`getSystemPrompt.ts`)
Sent as a `session.update` event over the data channel immediately after connection:
```ts
export function getSystemPrompt(): string {
  return `You are a helpful health insurance assistant for Dupa Health Insurance. 
  Help users understand their health cover options and answer questions about hospital 
  and extras cover products. Be concise, friendly, and professional.`
}
```

### Transcript Accumulation (`useTranscript.ts`)
Listens to data channel events:

| Event | Action |
|---|---|
| `response.audio_transcript.delta` | Append delta text to current agent message |
| `response.audio_transcript.done` | Finalise current agent message |
| `conversation.item.input_audio_transcription.completed` | Add completed user message |

Message shape: `{ id: string, role: 'user' | 'assistant', text: string }`

On session end: transcript state is cleared. No persistence.

### Agent State Detection (status indicator)

| Event | State |
|---|---|
| `input_audio_buffer.speech_started` | `listening` |
| `response.created` | `thinking` |
| `response.audio.delta` | `speaking` |
| `response.done` | `idle` |

### Cleanup on Voice Toggle OFF
- Close data channel
- Close `RTCPeerConnection`
- Stop all media tracks (releases microphone)
- Clear transcript state

---

## Implementation Phases

### Phase 1 — Working Voice Agent (this spec)
- Full UI as described above
- WebRTC connection to OpenAI Realtime API
- Voice I/O with transcript display
- Text input fallback
- Feature flag control
- No tool calling

### Phase 2 — Tool Calling (separate spec)
Mirror the ElevenLabs tool set using the OpenAI Realtime data channel:
- `navigate_to_page` — dispatches `app:navigate` window event
- `get_available_products` — dispatches `app:get-products` / listens for `app:products-ready`
- `scroll_to_product` — calls `window.scrollToProduct()`

Tools defined as part of `session.update` sent at connection time.

---

## Testing

- Unit tests for `useTranscript.ts` (pure state logic, no WebRTC dependency)
- Unit tests for `getSystemPrompt.ts`
- Integration/manual testing for WebRTC flow (WebRTC cannot be meaningfully unit-tested in JSDOM)
- Visual QA: mobile screen widths, collapse/expand, voice toggle states

---

## Reference: OpenAI Realtime Conversations Guide

Source: https://developers.openai.com/api/docs/guides/realtime-conversations

Key concepts and known issues to consult when debugging voice, transcript, or quality problems:

### Session Architecture
A Realtime session consists of three components:
- **Session object** — controls model, voice, and configuration (updated via `session.update`)
- **Conversation** — the ordered list of user and model items
- **Responses** — model-generated content added to the conversation

Maximum session duration is **60 minutes**. Most session properties can be updated mid-session except the output voice — once the model generates its first audio response, the voice cannot be changed.

### Recommended Voices
For optimal audio quality use **`marin`** or **`cedar`**. Other options: alloy, ash, ballad, coral, echo, sage, shimmer, verse.

### Text Interaction Pattern
1. Send `conversation.item.create` to add a user message
2. Send `response.create` to trigger the model
3. Server emits `response.output_text.delta` during generation
4. Server emits `response.done` when complete

### Voice Activity Detection (VAD)
VAD is enabled by default — the model auto-detects when the user stops speaking and generates a response. To implement push-to-talk (disable VAD):
- Set VAD mode off in `session.update`
- Manually send `input_audio_buffer.commit` when the user finishes speaking
- Then send `response.create` to trigger the model

**Ghost transcript fix:** Ghost transcripts (transcript appearing without real speech) are often caused by VAD being too sensitive. Tuning VAD threshold in `session.update` or switching to push-to-talk can resolve this.

### Transcript Events (for `useTranscript.ts`)

| Event | Use |
|---|---|
| `response.audio_transcript.delta` | Stream agent words in real-time |
| `response.audio_transcript.done` | Finalise the agent's completed turn |
| `conversation.item.input_audio_transcription.completed` | Finalised user speech turn |
| `response.output_text.delta` | Text-mode response streaming |
| `response.done` | Full response complete, contains final output |

### Out-of-Band Responses
Setting `conversation: "none"` in `response.create` generates a response outside the main conversation state. Useful for internal reasoning or metadata — the response won't appear in the transcript.

### Audio Buffer (WebSocket only)
WebSocket implementations require manual audio chunk management via `input_audio_buffer.append` (base64-encoded PCM, max 15 MB per chunk). WebRTC handles this automatically via the browser's media pipeline — no manual buffering needed.

### Known Quality Issues & Mitigations
- **Ghost transcripts** — VAD triggering on background noise; tune VAD sensitivity or use push-to-talk
- **Echo / feedback** — ensure `<audio>` playback element is not feeding back into the microphone input; use headphones or system echo cancellation
- **Choppy audio** — ICE candidate negotiation delay; ensure STUN servers are reachable and connection state is `connected` before sending audio
- **Transcript lag** — `response.audio_transcript.delta` events stream incrementally; accumulate deltas client-side rather than waiting for `done`

# Mock Health Insurance Website with Voice Agents

A server-rendered health insurance marketing website built with Next.js 16, React 19, and Tailwind CSS v4. The site presents hospital and extras cover products with a scrollable carousel and per-product detail pages, all driven from a local JSON catalogue. It integrates multiple AI voice agents — ElevenLabs, OpenAI Realtime, and Gemini Live — each accessible as a floating widget and connected to in-app navigation via a shared custom event system.

---

## Features

- **Home page** — hero banner and cover-category navigation cards
- **Hospital cover listing** — keyboard-navigable, scroll-snapping product carousel with per-product detail pages
- **Extras cover listing** — keyboard-navigable, scroll-snapping product carousel with per-product detail pages
- **Product detail pages** — dynamic `[slug]` routing with per-service coverage badges (Included / Restricted / Excluded)
- **Shared component interface** — ProductCard, ProductCarousel, ProductHeader, and ServicesList refactored to use unified CoverProduct interface for both hospital and extras products
- **Responsive layout** — mobile hamburger menu with slide-out panel, X close button, Escape-key dismissal, and focus management
- **Accessible by default** — skip link, ARIA labels, focus-visible rings, 44 px touch targets
- **JSON-driven catalogue** — products loaded from `src/data/` with zero external dependencies at runtime
- **QuoteWidget** — config-driven slide-in panel that collects user details (residency, cover type, DOB, state) with conditional field visibility, DOB validation, and cover-type routing to the correct listing page
- **AI Agent Integration** — vendor-agnostic event-based system for external LLM/AI agents to trigger in-app navigation and product discovery via tool calling
- **Dynamic Product Navigation** — AI agents can discover available insurance products and navigate to detail pages with context-aware guidance
- **Agent-Driven Product Scrolling** — AI agents can scroll the product carousel to specific products with persistent visual highlight (orange ribbon) for user attention
- **xAI Realtime Voice Agent** — floating WebSocket-based voice chat widget powered by xAI's Grok voice model with real-time speech-to-speech conversation, tool calling, and Langfuse tracing

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) |
| UI | React 19 + shadcn/ui |
| Styling | Tailwind CSS v4 |
| Language | TypeScript 5 |
| Testing | Jest 30 + React Testing Library; Playwright (e2e against staging) |

---

## Project Structure

```
src/
├── app/
│   ├── page.tsx                          # Home
│   ├── hospital-cover/
│   │   ├── page.tsx                      # Hospital listing
│   │   └── [slug]/page.tsx               # Hospital detail
│   ├── extras-cover/
│   │   ├── page.tsx                      # Extras listing
│   │   └── [slug]/page.tsx               # Extras detail
│   ├── api/
│   │   ├── openai-ephemeral-token/
│   │   │   └── route.ts                  # Server-side ephemeral token (OpenAI)
│   │   ├── gemini-ephemeral-token/
│   │   │   └── route.ts                  # Server-side ephemeral token (Gemini)
│   │   ├── xai-ephemeral-token/
│   │   │   └── route.ts                  # Server-side ephemeral token (xAI)
│   │   └── langfuse/
│   │       └── trace/
│   │           └── route.ts              # Receives trace events, creates Langfuse observations
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── QuoteWidget/
│   │   ├── index.tsx                     # Sheet wrapper + trigger button
│   │   ├── QuoteForm.tsx                 # Renders visible fields + submit button
│   │   ├── FieldRenderer.tsx             # Delegates to SelectField / DateField / RadioField
│   │   ├── useQuoteForm.ts               # Hook: state, visibility, resets, validation, submit
│   │   ├── useQuoteForm.test.ts          # 31 tests covering all hook behaviour
│   │   └── types.ts                      # FieldConfig, QuoteFormConfig, QuoteRoutingConfig
│   ├── layout/
│   │   ├── Navbar.tsx                    # Responsive nav with mobile slide-out menu
│   │   ├── Footer.tsx
│   │   ├── AppEventListener.tsx          # Handles app:* custom events from AI agents
│   │   └── ElevenLabsWidget.tsx          # ElevenLabs Convai voice widget + tool bridge
│   ├── OpenAIRealTimeVoiceAgent/
│   │   ├── index.tsx                     # Floating chat UI (collapsed icon + panel)
│   │   ├── useVoiceSession.ts            # WebRTC session lifecycle and event handling
│   │   ├── useTranscript.ts              # Conversation transcript state
│   │   ├── getSystemPrompt.ts            # Agent system prompt
│   │   └── types.ts                      # AgentStatus, TranscriptMessage
│   ├── GeminiLiveVoiceAgent/
│   │   ├── index.tsx                     # Floating chat UI (collapsed icon + panel)
│   │   ├── useGeminiLiveSession.ts       # WebSocket session lifecycle and message handling
│   │   ├── useAudioQueue.ts              # PCM audio decode and gapless playback queue
│   │   ├── useGeminiToolCalling.ts       # Tool definitions (Gemini format) + executeToolCall
│   │   ├── useTranscript.ts              # Conversation transcript state
│   │   ├── getGeminiSystemPrompt.ts      # Agent system prompt
│   │   └── types.ts                      # AgentStatus, TranscriptMessage
│   ├── XAIRealTimeVoiceAgent/
│   │   ├── index.tsx                     # Floating chat UI (collapsed Zap icon + panel)
│   │   ├── useXAIVoiceSession.ts         # WebSocket session lifecycle, mic capture, event handling
│   │   ├── useXAIAudioQueue.ts           # PCM audio decode and gapless playback queue
│   │   ├── useXAIToolCalling.ts          # Tool definitions + executeToolCall dispatcher
│   │   ├── useXAITranscript.ts           # Conversation transcript state
│   │   ├── getXAISystemPrompt.ts         # Agent system prompt
│   │   └── types.ts                      # AgentStatus, TranscriptMessage
│   ├── home/
│   │   ├── HeroBanner.tsx
│   │   └── CategoryCards.tsx
│   ├── hospital-cover/
│   │   ├── ProductCard.tsx
│   │   └── ProductCarousel.tsx
│   ├── product/
│   │   ├── ProductHeader.tsx
│   │   └── ServicesList.tsx
│   └── ui/                               # shadcn/ui primitives
├── lib/
│   ├── products.ts                       # Product types, adapters, and utilities
│   ├── langfuse-otel.ts                  # OTel + Langfuse singleton (standalone-safe initialisation)
│   └── useLangfuseTrace.ts               # Shared fire-and-forget Langfuse trace hook
└── data/
    ├── bupa_hospital_cover_products.json
    ├── bupa_extras_cover_products.json
    ├── quoteFormConfig.json              # All 12 form field definitions (type, options, showWhen)
    └── quoteRoutingConfig.json           # coverType value → URL path mapping
```

---

## Getting Started

**Prerequisites:** Node.js 20+

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Other scripts

| Command | Description |
|---|---|
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm test` | Jest (single run) |
| `npm run test:watch` | Jest in watch mode |
| `npm run test:e2e` | Playwright e2e tests against `STAGING_URL` (default `http://localhost:3000`) |

---

## Bug Process (Cloud Agents) and PR Staging Verification

Bugs go from report to merge with agents doing the work in the cloud and a human reviewing:

| Step | Who / where | How |
|---|---|---|
| 1. Report the bug | You | Open a GitHub issue: what you did, what you expected, what happened, which voice agent, your screen (resolution, Windows scaling, browser zoom) |
| 2. Confirm it | Claude agent (GitHub Actions) | `issue-reproduction.yml` reproduces it on the live site and replies on the issue: CONFIRMED / NOT_REPRODUCED / NEEDS_INFO, with screenshots and the likely cause. Add the `reproduce` label to run it again |
| 3. Fix it | Claude agent (cloud session) | On a bugfix branch: add an e2e test that fails because of the bug, fix the code, open a PR |
| 4. Verify the fix | Claude agent + Playwright (GitHub Actions) | `pr-staging.yml` deploys the PR to staging, runs the e2e tests and a live agent check, and posts the evidence on the PR |
| 5. Merge | You | Review the evidence on the PR and merge |

```
PR opened/updated → build → deploy to staging → ┬─ Playwright e2e ─┐
                                                 └─ Claude agent ───┴→ evidence comment on PR
```

| Piece | File | What it does |
|---|---|---|
| Issue workflow | `.github/workflows/issue-reproduction.yml` | On issue opened (or `reproduce` label): Claude reproduces it on production (`.github/agent/reproduce-issue.md`), then the result + screenshots are posted on the issue (`.github/scripts/build-issue-comment.mjs`) |
| PR workflow | `.github/workflows/pr-staging.yml` | Jobs: build → deploy (environment `staging`) → e2e + agent in parallel → evidence |
| E2E tests | `e2e/` — conventions in [`e2e/README.md`](e2e/README.md) | One folder per feature; each bugfix adds a test. Results and failure screenshots go to `e2e-evidence/` |
| Agent instructions | `.github/agent/verify-on-staging.md` | Claude reads the PR description, tests staging in a headless browser (Playwright MCP, `.github/agent/mcp.json`), writes `agent-evidence/report.md` + `verdict.txt` |
| Evidence comment | `.github/scripts/build-evidence-comment.mjs` | Builds the PR comment from Playwright's JSON report and the agent's report |
| Evidence images | `.github/scripts/push-evidence.sh` | Pushes screenshots to the `pr-evidence` branch (images only, never merged) so PR and issue comments can show them inline |

**Infrastructure**

| Item | Value |
|---|---|
| Staging app | `website-voice-agent-v1-staging` (same B1 plan as production; voice `ENABLE_*` flags all `false`, no API keys) |
| Azure login | OIDC via the existing deploy identity; federated subject `repo:LawN-ai/website-voice-agent-v1:environment:staging`; Website Contributor on the staging app |
| GitHub | Environment `staging`; secret `CLAUDE_CODE_OAUTH_TOKEN` (from `claude setup-token`); Claude GitHub App installed on this repo |

**Notes**
- One staging app: runs are queued (`concurrency: staging-app`), and staging shows the latest PR deployed.
- The issue workflow checks production, so the production app must be running.
- Claude's GitHub Action only runs when the workflow file matches `main`: a PR that changes a workflow gets no agent check.
- The repo is private on GitHub Free, so branch protection is unavailable: failing checks do not block the merge button — the reviewer is the gate.
- Write a PR description that says what was fixed and how to reproduce it; the agent uses it to decide what to test.
- A bugfix PR should add or update an e2e test so the fix stays protected; see [`e2e/README.md`](e2e/README.md).

---

## Environment Variables

Create a `.env.local` file at the project root. All variables are optional depending on which features you want enabled.

```env
# OpenAI Realtime Voice Agent
OPENAI_API_KEY=sk-...                           # Your OpenAI API key
OPENAI_REALTIME_MODEL=gpt-4o-realtime-preview   # Realtime API model identifier

# Gemini Live Voice Agent
GEMINI_API_KEY=your-gemini-api-key-here         # Your Gemini API key
GEMINI_LIVE_MODEL=gemini-3.1-flash-live-preview # Gemini Live model identifier

# xAI Realtime Voice Agent
XAI_API_KEY=xai-...                             # Your xAI API key
XAI_REALTIME_MODEL=grok-voice-think-fast-1.0   # xAI Grok voice model identifier

# Langfuse Observability (optional — traces voice sessions to Langfuse)
LANGFUSE_SECRET_KEY=sk-lf-...
LANGFUSE_PUBLIC_KEY=pk-lf-...
LANGFUSE_BASE_URL=https://cloud.langfuse.com
LANGFUSE_ENV=local
LANGFUSE_AGENT_TYPE=gemini-live-voice
LANGFUSE_MODEL=gemini-3.1-flash-live-preview

# Feature flags — set to "true" to enable each widget
ENABLE_OPENAI_VOICE_AGENT=true                  # OpenAI Realtime floating voice widget
ENABLE_ELEVENLABS_WIDGET=true                   # ElevenLabs Convai voice widget
ENABLE_GEMINI_VOICE_AGENT=true                  # Gemini Live floating voice widget
ENABLE_XAI_VOICE_AGENT=true                     # xAI Realtime floating voice widget
```

All voice widgets are **disabled by default** and can be enabled independently.

The `ENABLE_*` flags are read at **request time** (the root layout calls `await connection()`), so on a hosted deployment such as Azure App Service they are set in the host's runtime environment variables. Changing a flag only needs an app restart, not a rebuild.

---

## Adding Products

### Hospital Cover Products

Hospital cover products are loaded from `src/data/bupa_hospital_cover_products.json`. Each entry follows this shape:

```json
{
  "product_name": "Basic Accident Only Hospital",
  "hospital_cover_level": "Basic",
  "price_per_week": "$19.20",
  "excess": "$750",
  "hospital_services": [
    { "service": "Accommodation (overnight and day admission)", "cover_level": "included" },
    { "service": "Rehabilitation", "cover_level": "restricted" },
    { "service": "Brain and nervous system", "cover_level": "excluded" }
  ]
}
```

### Extras Cover Products

Extras cover products are loaded from `src/data/bupa_extras_cover_products.json`. Each entry follows this shape:

```json
{
  "product_name": "Basic Wellness",
  "extras_cover_level": "Basic",
  "price_per_week": "$15.50",
  "services": [
    { "service": "Dental", "cover_level": "included" },
    { "service": "Optical", "cover_level": "restricted" },
    { "service": "Physiotherapy", "cover_level": "excluded" }
  ]
}
```

### Shared Product Interface

Both hospital and extras products are transformed into a unified `CoverProduct` interface via adapters (`toHospitalCoverProduct()` and `toExtrasCoverProduct()` in `src/lib/products.ts`). This allows components like ProductCard, ProductCarousel, ProductHeader, and ServicesList to work seamlessly with both product types.

Valid `cover_level` values: `"included"` | `"restricted"` | `"excluded"`.

Product detail page slugs are derived automatically from `product_name` via `slugify()` in `src/lib/products.ts`.

---

## Conventions

**`data-component` attributes** — every component renders a `data-component="ComponentName"` attribute on its root element. This makes it trivial to trace rendered HTML back to the source file.

**No inline type destructuring** — complex response shapes get a named interface before use:

```ts
// avoid
const { data }: { data: Product[] } = res.json()

// prefer
interface ProductResponse { data: Product[] }
const { data } = res.json() as ProductResponse
```

**Helper functions over inline logic** — event handlers, derivations, and conditional class names are extracted into named functions rather than written inline inside JSX.

---

## QuoteWidget

A config-driven slide-in panel mounted on the Hospital Cover and Extras Cover listing pages. Users click "Update quote" to open the panel, fill in their details, and submit to be routed to the correct cover page.

### How It Works

All field definitions live in `src/data/quoteFormConfig.json`. The `useQuoteForm` hook reads the config and drives all behaviour — no logic lives in the components.

```
quoteFormConfig.json (12 fields)
    ↓
useQuoteForm hook
    ├── visibleFields   — filters fields whose showWhen conditions match current values
    ├── getOptions      — resolves optionsWhen branches in order; falls back to last no-condition branch
    ├── handleChange    — updates value; cascades resets to all dependent fields
    ├── handleBlur      — validates DD/MM/YYYY format and age 17–120 for date fields
    ├── isSubmitEnabled — true when all visible required fields are filled with no errors
    └── handleSubmit    — looks up coverType in quoteRoutingConfig; calls router.push if matched

QuoteWidget (index.tsx)
    └── Sheet (slide-in panel)
            ├── trigger button — "Update quote"
            ├── dark header — "Confirm details" + close button
            └── QuoteForm
                    └── FieldRenderer (per visible field)
                            ├── SelectField — <select> with custom chevron
                            ├── DateField   — <input type="text"> with DD/MM/YYYY placeholder
                            └── RadioField  — <fieldset> with radio inputs
```

### Field Config Shape

Each entry in `quoteFormConfig.json` follows `FieldConfig`:

```ts
interface FieldConfig {
  id: string
  type: 'select' | 'date' | 'radio'
  label: string
  required: boolean
  showWhen?: Record<string, string[]>      // field is visible when all conditions match
  options?: OptionItem[]                   // static options
  optionsWhen?: ConditionalOptions[]       // conditional options; first matching branch wins
  defaultValue?: string
}
```

`showWhen` and `optionsWhen.when` both use the same condition shape — a map of `fieldId → allowed values[]`. All entries must match (AND logic).

### Routing

`src/data/quoteRoutingConfig.json` maps `coverType` values to URL paths:

```json
{
  "hospital_only": "/hospital-cover",
  "extras_only":   "/extras-cover"
}
```

Cover types with no entry (e.g. `packages`, `ambulance`) leave the panel open without navigating — intentional behaviour. `handleSubmit` returns `false` in this case.

### Conditional Visibility Examples

| Field | Visible when |
|---|---|
| `partnerDob` | `coverFor` is `couples` or `families` |
| `child21Radio` | `coverFor` is `families` or `single_parents` |
| `incomeBracket` | `residency` is `resident` or `permanent` |
| `visaType` | `residency` is `ovc` |
| `visaClass` | `residency` is `oshc` |
| `durationOfStay` | `residency` is `oshc` |
| `coverType` | `residency` is `resident`, `permanent`, or `ovc` |

### Files

| File | Purpose |
|---|---|
| `src/data/quoteFormConfig.json` | 12 field definitions with types, labels, options, and visibility rules |
| `src/data/quoteRoutingConfig.json` | coverType → route mapping |
| `src/components/QuoteWidget/types.ts` | TypeScript interfaces: `FieldConfig`, `QuoteFormConfig`, `QuoteRoutingConfig` |
| `src/components/QuoteWidget/useQuoteForm.ts` | All form logic — state, visibility, dependent resets, DOB validation, routing |
| `src/components/QuoteWidget/useQuoteForm.test.ts` | 31 unit tests covering every hook behaviour |
| `src/components/QuoteWidget/FieldRenderer.tsx` | Renders a single field as select, date input, or radio group |
| `src/components/QuoteWidget/QuoteForm.tsx` | Maps visible fields to FieldRenderer; renders submit button |
| `src/components/QuoteWidget/index.tsx` | Sheet panel wrapper with trigger button |

---

## AI Agent Integration

### Architecture: Custom Event Bridge

All three voice agent integrations share a common event-driven architecture. Each agent dispatches `CustomEvent`s on `window`, and `AppEventListener` acts on them. This decouples the agent interface from application logic, enabling seamless integration while maintaining vendor agnosticism.

**Flow:**

```
AI Agent Tool Call
    ↓
Agent widget/hook receives call
    ↓
Dispatches CustomEvent('app:action-name')
    ↓
AppEventListener listens for event
    ↓
Executes actual UI behavior
    ↓
Returns response to agent
```

**Why this pattern?**

1. **Vendor-agnostic** — The UI logic (AppEventListener) doesn't know about any specific agent. Swap in a different AI provider by replacing just the widget.
2. **Extensible** — New tools can be added to any agent without changing the event system or UI components.
3. **Testable** — Events can be dispatched directly in tests without needing the widget or agent.
4. **Decoupled** — Each widget is a thin translation layer; the real logic lives in the application event handlers.

### AppEventListener (`src/components/layout/AppEventListener.tsx`)

The AppEventListener is a client-side component mounted globally in the root layout. It listens for application-level events dispatched by any agent and executes the corresponding actions:

| Event | Payload | Action |
|---|---|---|
| `app:navigate` | `{ detail: { path: string } }` | Calls `router.push(path)` |
| `app:get-products` | — | Fetches product catalogue, dispatches `app:products-ready` |
| `app:products-ready` | `{ detail: { products } }` | Consumed by the requesting agent |

### ElevenLabsWidget (`src/components/layout/ElevenLabsWidget.tsx`)

The ElevenLabsWidget provides the interface between the ElevenLabs Convai agent and the application. It exposes three tools the LLM can call via its tool-calling mechanism:

- `navigate_to_page({ page })` — dispatches `app:navigate`
- `get_available_products()` — dispatches `app:get-products`, awaits `app:products-ready`
- `scroll_to_product({ product_name })` — calls `window.scrollToProduct()` directly

The widget is mounted globally in the root layout, so it's available on every page.

#### Example: Scroll-to-Product Integration

Here's how a single agent tool call flows through the system:

1. **Agent prompts user:** "Which product would you like to see?"
2. **User responds:** "Show me the Gold plan"
3. **Agent calls tool:** `scroll_to_product({ product_name: 'Gold Comprehensive Hospital' })`
4. **ElevenLabsWidget handler** receives the call and invokes `window.scrollToProduct('Gold Comprehensive Hospital')`
5. **ProductCarousel** (which registered the function) finds and scrolls to the card, adds the `highlight` class. The scroll container is `position: relative` so each card's `offsetLeft` is measured from the carousel, not the page (see issue #12; protected by `e2e/carousel/scroll-to-product.spec.ts`)
6. **CSS rule** makes the orange highlight ribbon visible
7. **Highlight persists** until the user scrolls to a different product

#### Implementing New Tools

To add a new ElevenLabs tool, define the handler in `ElevenLabsWidget.tsx` and add it to `event.detail.config.clientTools`. Each tool should:

1. Accept parameters from the agent call
2. Execute the necessary action (directly or via event dispatch)
3. Return a JSON response to the agent with status and message

#### Product Helper Function

A `getProductsForAgent()` utility function in `src/lib/products.ts` formats all products for LLM consumption:

```typescript
export function getProductsForAgent(): ProductForAgent[] {
  // Returns combined list of hospital and extras products
  // Each with: name, type, price, excess, path, and full service details
}
```

This centralizes the logic for preparing product data for external consumption, ensuring consistent formatting across the application.

**Enhanced Navigation Guidance**

When any agent navigates to a product category page (`/hospital-cover` or `/extras-cover`), the `navigate_to_page` response includes context-aware guidance:

```json
{
  "status": "success",
  "current_path": "/hospital-cover",
  "message": "Navigated to /hospital-cover. Call get_available_products() to see available plans.",
  "suggested_next_action": "get_available_products"
}
```

---

## OpenAI Realtime Voice Agent

A floating voice chat widget that uses the OpenAI Realtime API for near-real-time speech-to-speech conversation over WebRTC.

**Feature flag:** `ENABLE_OPENAI_VOICE_AGENT=true`

### Component Overview

Located at `src/components/OpenAIRealTimeVoiceAgent/`:

| File | Purpose |
|---|---|
| `index.tsx` | Floating UI widget — collapsed icon and expanded chat panel |
| `useVoiceSession.ts` | WebRTC session lifecycle, data channel event handling |
| `useTranscript.ts` | Conversation transcript state management |
| `getSystemPrompt.ts` | Agent system prompt |
| `types.ts` | Shared types (`AgentStatus`, `TranscriptMessage`) |

**UI features:**
- Floating amber/dark icon fixed above the footer — expands into a chat panel
- Real-time voice conversation with bidirectional audio via WebRTC
- Conversation transcript showing both user and assistant messages
- Status indicator: Listening / Thinking / Speaking
- Text input fallback for typed messages
- User message placeholder bubble appears immediately on speech commit, fills in when transcription completes

### How It Works

**Connection flow:**

```
1. POST /api/openai-ephemeral-token
       ↓ calls OpenAI /v1/realtime/client_secrets
       ↓ returns short-lived ephemeral key

2. Browser creates RTCPeerConnection
       ↓ getUserMedia() — captures mic audio
       ↓ createDataChannel('oai-events') — for sending/receiving JSON events

3. SDP offer → POST https://api.openai.com/v1/realtime/calls
       ↓ returns SDP answer
       ↓ WebRTC connection established

4. dc.onopen → send session.update to configure the session

5. Audio flows bidirectionally over the RTC connection
   Events flow over the data channel (JSON messages)
```

**Data channel events handled:**

| Event | Action |
|---|---|
| `input_audio_buffer.committed` | Show placeholder user bubble immediately |
| `input_audio_buffer.speech_started` | Set status → Listening |
| `response.created` | Set status → Thinking |
| `output_audio_buffer.started` | Set status → Speaking |
| `output_audio_buffer.stopped` / `response.done` | Set status → Idle |
| `response.output_audio_transcript.delta` | Append to assistant bubble |
| `response.output_audio_transcript.done` | Finalise assistant bubble |
| `conversation.item.input_audio_transcription.completed` | Fill in user placeholder bubble |

### Critical: session.update Schema for WebRTC Calls API

The `/v1/realtime/calls` (WebRTC) endpoint has a **different session schema** from the standard WebSocket realtime API. Getting this wrong causes a silent `invalid_request_error` that prevents transcription from ever being configured.

The correct `session.update` payload:

```json
{
  "type": "session.update",
  "session": {
    "type": "realtime",
    "instructions": "...",
    "audio": {
      "input": {
        "turn_detection": { "type": "semantic_vad" },
        "transcription": { "model": "whisper-1" }
      }
    }
  }
}
```

**Key requirements:**
- `session.type: "realtime"` is **required** in every `session.update` — omitting it returns `missing_required_parameter`
- `turn_detection` and `transcription` are nested under `session.audio.input`, **not** top-level session fields
- `transcription.model` must be `"whisper-1"` (or another supported model — see guide)

**What does NOT work (common mistakes):**
```json
// ❌ Missing session.type
{ "session": { "instructions": "...", "turn_detection": {...} } }

// ❌ Wrong field nesting (standard WebSocket API shape, not WebRTC)
{ "session": { "type": "realtime", "input_audio_transcription": { "model": "whisper-1" } } }

// ❌ Wrong transcription nesting
{ "session": { "type": "realtime", "audio": { "input": { "input_audio_transcription": {...} } } } }
```

### Transcript Timing

OpenAI sends `conversation.item.input_audio_transcription.completed` **asynchronously** — it typically arrives after the assistant has already started or finished responding. Without handling this, the user's message bubble appears below the assistant's reply, which looks wrong.

**Fix:** On `input_audio_buffer.committed`, immediately insert a pending user bubble (animated dots) with the `item_id`. When `.completed` arrives, find that bubble by `item_id` and replace the dots with the actual transcript text.

### WebRTC and Microphone Permissions

The agent uses WebRTC for audio streaming. Users are prompted for microphone permission when starting a session. Permissions can be managed in browser settings.

### Reference Guides

- [OpenAI Realtime Conversations Guide](https://developers.openai.com/api/docs/guides/realtime-conversations) — session setup, event schema, turn detection
- [OpenAI Realtime Transcription Guide](https://developers.openai.com/api/docs/guides/realtime-transcription) — configuring input audio transcription, supported models, delta vs completed events

---

## Gemini Live Voice Agent

A floating voice chat widget powered by the `@google/genai` SDK, connecting to `gemini-3.1-flash-live-preview` via a persistent WebSocket. Audio is streamed as base64-encoded PCM in both directions; the browser plays model audio through a Web Audio API queue.

**Feature flag:** `ENABLE_GEMINI_VOICE_AGENT=true`

### Component Overview

Located at `src/components/GeminiLiveVoiceAgent/`:

| File | Purpose |
|---|---|
| `index.tsx` | Floating UI widget — collapsed `Sparkles` icon and expanded chat panel (green accent) |
| `useGeminiLiveSession.ts` | WebSocket session lifecycle — token fetch, mic setup, message handling, tool dispatch |
| `useAudioQueue.ts` | Decodes base64 24 kHz PCM chunks and schedules them for seamless gapless playback |
| `useGeminiToolCalling.ts` | Tool definitions in Gemini `functionDeclarations` format + `executeToolCall` dispatcher |
| `useTranscript.ts` | Conversation transcript state — accumulates assistant deltas by turn ID |
| `getGeminiSystemPrompt.ts` | ABC Health Insurance system prompt with role, tools, taskflow, and guardrails |
| `types.ts` | `AgentStatus`, `TranscriptMessage` |

Server route at `src/app/api/gemini-ephemeral-token/route.ts` mints a single-use ephemeral token server-side so the API key is never exposed to the browser.

**UI features:**
- Floating green-accent icon fixed above the footer (`bottom-44 right-6`) — expands into a 300×420 px dark panel
- Real-time voice conversation via WebSocket audio streaming
- Bidirectional transcript: user speech (from input transcription) and assistant text (from output transcription)
- Status indicator: Listening / Thinking / Speaking
- Text input fallback for typed messages (enabled only when voice session is active)
- Interrupt support — model audio queue clears immediately on user barge-in

### How It Works

**Connection flow:**

```
1. POST /api/gemini-ephemeral-token
       ↓ server calls GoogleGenAI.authTokens.create({ uses: 1, expireTime })
       ↓ returns { name: ephemeralToken, model }

2. Browser calls navigator.mediaDevices.getUserMedia({ audio: true })

3. GoogleGenAI({ apiKey: ephemeralToken }).live.connect({
       model,
       config: { responseModalities, systemInstruction, tools, inputAudioTranscription, outputAudioTranscription },
       callbacks: { onopen, onmessage, onerror, onclose }
   })
       ↓ WebSocket connection established
       ↓ onopen → setIsConnected(true), status = 'listening'

4. ScriptProcessorNode captures mic at 16 kHz
       ↓ Float32 → Int16 → base64
       ↓ session.sendRealtimeInput({ audio: { data, mimeType: 'audio/pcm;rate=16000' } })

5. Model audio arrives as base64 24 kHz PCM in onmessage
       ↓ useAudioQueue.enqueue() → AudioContext → gapless playback

6. Transcripts arrive as outputTranscription / inputTranscription deltas in onmessage
       ↓ useTranscript accumulates them into the chat panel

7. Tool calls arrive in onmessage as toolCall.functionCalls
       ↓ executeToolCall() dispatches app:* events (same event bridge as OpenAI/ElevenLabs)
       ↓ session.sendToolResponse() returns results to the model
```

### Audio Pipeline

- **Mic input:** `ScriptProcessorNode` at 16 kHz → Float32 → Int16 → base64 PCM → `sendRealtimeInput`
- **Model output:** base64 24 kHz PCM → Int16 → Float32 → `AudioBufferSourceNode` scheduled with `nextStartTimeRef` for gapless playback
- **Interrupts:** `useAudioQueue.interrupt()` stops all queued source nodes and resets the schedule pointer

### Tool Calling

Tools are defined in Gemini `functionDeclarations` format (no `type: 'function'` wrapper — different from OpenAI). The same three tools as ElevenLabs and OpenAI are supported:

| Tool | Description |
|---|---|
| `navigate_to_page` | Navigates to a URL path via `app:navigate` event |
| `get_available_products` | Fetches product catalogue via `app:get-products` / `app:products-ready` events |
| `scroll_to_product` | Calls `window.scrollToProduct()` to highlight a product card |

### Key Implementation Notes

- `GoogleGenAI` must be constructed with `httpOptions: { apiVersion: 'v1alpha' }` — the Live API is only available on this version
- `responseModalities` must be cast: `['AUDIO' as Modality]` due to SDK type constraints
- `toolDefinitions` requires `as any` cast when passed to `tools[].functionDeclarations` due to SDK `Schema`/`Type` constraints
- `onmessage` callback receives `LiveServerMessage` (SDK type); `onerror` receives `ErrorEvent`

---

## xAI Realtime Voice Agent

A floating voice chat widget that uses the xAI Realtime API for speech-to-speech conversation over a persistent WebSocket connection.

**Feature flag:** `ENABLE_XAI_VOICE_AGENT=true`

### Component Overview

Located at `src/components/XAIRealTimeVoiceAgent/`:

| File | Purpose |
|---|---|
| `index.tsx` | Floating UI widget — collapsed Zap icon and expanded chat panel |
| `useXAIVoiceSession.ts` | WebSocket session lifecycle, mic capture, audio streaming, event handling |
| `useXAIAudioQueue.ts` | PCM audio decode and gapless playback queue |
| `useXAIToolCalling.ts` | Tool definitions + `executeToolCall` dispatcher |
| `useXAITranscript.ts` | Conversation transcript state management |
| `getXAISystemPrompt.ts` | Agent system prompt |
| `types.ts` | Shared types (`AgentStatus`, `TranscriptMessage`) |

Server route at `src/app/api/xai-ephemeral-token/route.ts` mints a short-lived ephemeral token server-side so the API key is never exposed to the browser.

**UI features:**
- Floating dark icon (Zap) fixed above the footer — expands into a 300×420 px dark panel
- Real-time voice conversation via WebSocket audio streaming
- Bidirectional transcript: user speech and assistant text
- Status indicator: Listening / Thinking / Speaking
- Text input fallback for typed messages (enabled only when voice session is active)
- Interrupt support — model audio queue clears immediately on user barge-in

### How It Works

**Connection flow:**

```
1. POST /api/xai-ephemeral-token
       ↓ server calls xAI POST /v1/realtime/client_secrets
       ↓ response shape: { value: string } or { value: { value: string, expires_at: number } }
       ↓ normalises to { token: string, model: string }

2. Browser calls navigator.mediaDevices.getUserMedia({ audio: true })

3. new WebSocket(
       `wss://api.x.ai/v1/realtime?model=${model}`,
       [`xai-client-secret.${token}`]
   )
       ↓ ws.onopen → setIsConnected(true), send session.update

4. ScriptProcessorNode captures mic at 24 kHz
       ↓ Float32 → Int16 → base64 PCM
       ↓ send { type: 'input_audio_buffer.append', audio }

5. Model audio arrives as base64 PCM in response.output_audio.delta
       ↓ useXAIAudioQueue.enqueue() → AudioContext → gapless playback

6. Transcripts arrive as response.output_audio_transcript.delta
       ↓ useXAITranscript accumulates them into the chat panel

7. Tool calls arrive as response.function_call_arguments.done
       ↓ executeToolCall() dispatches app:* events (same event bridge as other agents)
       ↓ sends conversation.item.create (function_call_output) + response.create
```

### WebSocket Events Handled

| Event | Action |
|---|---|
| `input_audio_buffer.speech_started` | Set status → Listening; interrupt audio queue |
| `response.created` | Set status → Thinking |
| `response.output_audio.delta` | Enqueue audio chunk; set status → Speaking |
| `response.output_audio_transcript.delta` | Append to assistant bubble |
| `response.output_audio_transcript.done` | Finalise assistant bubble |
| `conversation.item.added` | Add user speech transcript bubble |
| `response.function_call_arguments.done` | Execute tool call, send result back |
| `response.done` | Set status → Idle |

### Token Normalisation

The xAI `/v1/realtime/client_secrets` endpoint may return the token in two shapes:

```json
// Flat string
{ "value": "xai-secret-..." }

// Nested object
{ "value": { "value": "xai-secret-...", "expires_at": 1234567890 } }
```

The server route normalises both to `{ token: string, model: string }` before returning to the browser.

### Tool Calling

The same three tools as the other agents are supported, using the same `app:*` custom event bridge:

| Tool | Description |
|---|---|
| `navigate_to_page` | Navigates to a URL path via `app:navigate` event |
| `get_available_products` | Fetches product catalogue via `app:get-products` / `app:products-ready` events |
| `scroll_to_product` | Calls `window.scrollToProduct()` to highlight a product card |

---

## Langfuse Observability

The `GeminiLiveVoiceAgent` is instrumented with [Langfuse](https://langfuse.com) for AI observability. Each voice session creates a Langfuse session; each transcript event creates a separate trace linked by session ID.

**Feature flag:** Enabled when `LANGFUSE_SECRET_KEY` and `LANGFUSE_PUBLIC_KEY` are set.

### What is traced

| Event | Langfuse type | Trigger |
|---|---|---|
| User speech transcript | Span (`user-input`) | Each `inputTranscription` from Gemini Live |
| Assistant response | Generation (`assistant-output`) | On `turnComplete` with fully assembled text |
| Tool call + result | Tool span (`<toolName>`) | After each tool executes |

All traces are grouped in a Langfuse **session** per voice session. Tags (`LANGFUSE_ENV`, `LANGFUSE_AGENT_TYPE`) and metadata (`LANGFUSE_MODEL`) are attached to every trace for filtering.

**Coverage:** Both `GeminiLiveVoiceAgent` and `OpenAIRealTimeVoiceAgent` are instrumented. The same `/api/langfuse/trace` route and `useLangfuseTrace` hook (at `src/lib/useLangfuseTrace.ts`) serve both agents.

### Architecture

```
GeminiLiveVoiceAgent
    ↓ useLangfuseTrace hook (client)
        ↓ fire-and-forget POST /api/langfuse/trace
            ↓ route.ts (server)
                ↓ startActiveObservation (@langfuse/tracing)
                    ↓ LangfuseSpanProcessor → Langfuse Cloud
```

The `langfuse-otel.ts` singleton initialises OpenTelemetry at module load time (standalone-safe — does not rely on Next.js `instrumentation.ts`).

### Setup

Add to `.env.local`:

```env
LANGFUSE_SECRET_KEY=sk-lf-...
LANGFUSE_PUBLIC_KEY=pk-lf-...
LANGFUSE_BASE_URL=https://cloud.langfuse.com
LANGFUSE_ENV=local
LANGFUSE_AGENT_TYPE=gemini-live-voice
LANGFUSE_MODEL=gemini-3.1-flash-live-preview
```

Set `LANGFUSE_ENV=production` in your deployed environment.

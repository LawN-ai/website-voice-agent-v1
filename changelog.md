20-DEC-2026
- Added step 2 of the cloud bug process: `issue-reproduction.yml` has a Claude agent reproduce each new issue on production and reply with a verdict and screenshots
- Moved the carousel test to the reference branch `reference/carousel-scroll-test-local` so the cloud agents write it; `e2e/` starts empty and the PR evidence comment now reads Playwright's JSON report for any test

19-DEC-2026
- Fixed issue #12: scrollToProduct hid the requested card on wide screens (~2040px+) because `offsetLeft` was measured from the page; the carousel's scroll container is now `relative`. Added `e2e/carousel/scroll-to-product.spec.ts`
- Added PR staging verification: `pr-staging.yml` deploys each PR to a new Azure staging app, runs a Playwright scroll_to_product test and a Claude agent against it, and posts results + screenshots on the PR
- Added Playwright e2e setup (`npm run test:e2e`); Jest now ignores `e2e/`
- Matched the scroll_to_product e2e test to the reported bug (found in Langfuse: Gemini, Gold Comprehensive → Bronze Basic, card hidden from ~2040px page width): widths now 1024/1440/1707/2048/2560, plus a replay of that exact move
- Organised e2e tests into one folder per feature (`e2e/carousel/`) and added `e2e/README.md` with conventions for people and AI agents

23-SEP-2026
- Fixed voice agents missing on Azure: root layout now calls `await connection()` so ENABLE_* flags are read at request time instead of being baked into prerendered HTML during the CI build

04-MAY-2026
- Fixed isConnected state: set to true in ws.onopen instead of waiting for session.created (xAI does not send that event)
- Fixed ephemeral token extraction: route was reading data.value (correct); tests updated to mock { value: ... } shape instead of { client_secret: ... }
- Updated README.md with full xAI Realtime Voice Agent section, project structure, and environment variables

03-MAY-2026
- Added XAIRealTimeVoiceAgent using xAI grok-voice-think-fast-1.0 with WebSocket + ephemeral token auth, matching features of existing OpenAI and Gemini voice agents
- Refactored XAIRealTimeVoiceAgent: fixed test import ordering, removed unnecessary useCallback wrappers
- Added XAIRealTimeVoiceAgent UI component (FAB + expanded panel, black/white theme, Zap icon)
- Refactored useXAIVoiceSession: extracted encodePcmToBase64, destructured audioQueue, added .catch() on async tool call, renamed t→track
- Fixed useXAIVoiceSession spec gaps: pending tool call tracking, setStatus('thinking') on function call, itemId from event, 5 new tests
- Task 7 (XAIRealTimeVoiceAgent): Implemented useXAIVoiceSession hook — fetches ephemeral token, opens WebSocket to xAI Realtime API with xai-client-secret sub-protocol, starts mic via getUserMedia/ScriptProcessorNode, handles inbound events (session.created, speech_started, response.created/done, audio delta/transcript, function calls), integrates Langfuse tracing; all 13 TDD tests passing.
- Task 6 (XAIRealTimeVoiceAgent): Implemented XAI ephemeral token API route at `src/app/api/xai-ephemeral-token/route.ts` — validates XAI_API_KEY and XAI_REALTIME_MODEL env vars, calls xAI `/v1/realtime/client_secrets` endpoint with 300s expiry, returns xAI response body plus appended model field; all 5 TDD tests passing. Note: exact response field containing token (likely `client_secret`) verified once against real API during useXAIVoiceSession Task 7 integration.
- Task 5 (XAIRealTimeVoiceAgent): Implemented useXAIToolCalling module with three tools (navigate_to_page, get_available_products, scroll_to_product) — logic identical to OpenAI agent; uses DOM events (app:navigate, app:get-products, app:products-ready) and window.scrollToProduct; all 15 TDD tests passing.
- Task 4 (XAIRealTimeVoiceAgent): Implemented useXAITranscript hook — manages transcript state with addUserMessage, appendAssistantDelta, finaliseAssistantMessage (no-op), and clear methods; accumulates assistant deltas into single messages; all 6 TDD tests passing.
- Task 3 (XAIRealTimeVoiceAgent): Implemented useXAIAudioQueue hook — decodes base64 24kHz 16-bit signed PCM chunks, schedules AudioBufferSourceNodes via Web Audio API with precise gapless timing, supports interrupt() to stop all queued sources; all 6 TDD tests passing.
- Fixed XAI system prompt quality issues — added <examples> section matching OpenAI agent, restored product name examples to scroll_to_product instruction, fixed XML encoding in taskflow subtask name (&amp;), expanded test suite from 4 to 6 tests covering all three tool names and product offerings constraints; all 6 tests passing.
- Task 2 (XAIRealTimeVoiceAgent): Created getXAISystemPrompt.ts with ABC Health Insurance consultant configuration — role, persona, conversation protocol (one-idea rule, micro-questions, no markdown, phonetic numbers, brevity), constraints, product offerings, tools (navigate_to_page, get_available_products, scroll_to_product), taskflow (initial engagement, needs assessment, product discovery), and guardrails; all 4 TDD tests passing.
- Task 1 (XAIRealTimeVoiceAgent): Created types.ts with AgentStatus ('idle' | 'listening' | 'thinking' | 'speaking') and TranscriptMessage interface (id, role, text, pending?); all 3 TDD tests passing.

28-APR-2026
- Refactored useQuoteForm.ts for readability — extracted setState updater logic into named pure functions (resetDependentFields, clearFieldErrors, applyFieldError), introduced isFieldVisible and isFieldCompleted helpers to eliminate inline chaining, and replaced all single-character/abbreviated variable names with descriptive identifiers; all 31 tests pass.

27-APR-2026
- Added config-driven QuoteWidget slide-in panel to hospital-cover and extras-cover pages — JSON-driven fields with conditional visibility, DOB validation, and cover-type routing; 31 tests, all passing.
- Task 3 (QuoteWidget): Added useQuoteForm hook with full TDD coverage — 31 tests covering initial state, visibleFields, handleChange with dependent resets, getOptions with conditional logic, handleBlur DOB validation, isSubmitEnabled, and handleSubmit routing.

23-APR-2026
- Added Langfuse observability to OpenAIRealTimeVoiceAgent — moved useLangfuseTrace to src/lib/ for shared use, wired initSession/logUserInput/logAssistantOutput/logToolCall into useVoiceSession; all 185 tests pass.

22-APR-2026
- Fixed 3 runtime bugs in Langfuse trace route: changed user_input from asType 'event' to 'span' (LangfuseEvent has no update()), wrapped all startActiveObservation calls in propagateAttributes to correctly set sessionId/tags/metadata on traces; all 11 tests pass.
- Added Langfuse AI observability to GeminiLiveVoiceAgent — voice sessions, user inputs, assistant outputs, and tool calls are traced via /api/langfuse/trace
- Task 5 (Langfuse observability): Integrated useLangfuseTrace into useGeminiLiveSession — logUserInput on inputTranscription, logAssistantOutput on turnComplete with accumulated text, logToolCall per tool execution, initSession on startSession; 2 new TDD tests added, all 184 tests pass.
- Fixed langfuse trace route: added try/catch for malformed JSON (returns 400), added 400 for unknown event types, and added 4 span.update assertion tests; all 11 tests pass.
- Task 3 (Langfuse observability): Added POST /api/langfuse/trace route handling user_input, assistant_output, and tool_call event types via startActiveObservation; all 7 TDD tests pass. Added Request and Response class polyfills to jest.setup.ts for Web Fetch API support in jsdom.
- Updated system prompt with conversation protocol - one idea rule and keep response concise and ideal for voice response.

18-APR-2026
- Added GeminiLiveVoiceAgent: independent Gemini Live API voice agent with mic toggle, transcript, text input, tool calling, and PCM audio playback via AudioContext
- Task 7 (Gemini Live Voice Agent): Implemented GeminiLiveVoiceAgent floating UI panel — green accent (oklch(0.58 0.12 155)), Sparkles icon, collapsible panel with transcript, voice toggle, text input/send; all 9 tests passing
- Fixed 4 TypeScript type errors in useGeminiLiveSession: responseModalities cast to Modality, toolDefinitions cast as any, onmessage typed as LiveServerMessage, onerror typed as ErrorEvent; all 7 tests pass, tsc --noEmit clean
- Task 6 (Gemini Live Voice Agent): Implemented useGeminiLiveSession hook — fetches ephemeral token, requests mic via getUserMedia, connects to Gemini Live via @google/genai, pipes 16kHz PCM audio, handles model audio/transcriptions/tool calls; exposes startSession, endSession, sendTextMessage; all 7 tests passing
- Task 5 (Gemini Live Voice Agent): Implemented useAudioQueue hook for gapless PCM audio playback — decodes base64 24kHz 16-bit signed PCM chunks, schedules AudioBufferSourceNodes via Web Audio API with precise timing, supports interrupt(); all 6 tests passing
- Task 4 (Gemini Live Voice Agent): Implemented useToolCalling module with Gemini functionDeclarations format — three tools (navigate_to_page, get_available_products, scroll_to_product) with DOM event dispatching; all 16 tests passing
- Task 3 (Gemini Live Voice Agent): Created foundational files for GeminiLiveVoiceAgent component — types.ts (AgentStatus, TranscriptMessage), useTranscript hook with message state management, getSystemPrompt with ABC Health Insurance assistant configuration; all 10 tests passing
- Task 2 (Gemini Live Voice Agent): Added server-side ephemeral token API route at /api/gemini-ephemeral-token using TDD; mints single-use tokens via @google/genai authTokens.create with 30-min expiry; 5 tests pass
- Task 1 (Gemini Live Voice Agent): Installed @google/genai SDK and added ENABLE_GEMINI_VOICE_AGENT, GEMINI_API_KEY, GEMINI_LIVE_MODEL env vars to .env.example and .env.local; all 112 tests pass
- Design update (Safe theme): Applied Linear/Vercel-inspired redesign to home, hospital cover, and product detail pages — new typography (Inter Tight + Inter), off-white palette (#FAFAF7), soft green accent, hairline borders, sticky nav with blur, hero art card, clean product cards with updated badge pills; all 112 tests pass
- added scroll buttons to top of carousel

15-APR-2026
- Phase 2 complete: Added tool calling to OpenAI Realtime Voice Agent — navigate_to_page, get_available_products, scroll_to_product — with full XML system prompt, 16 unit tests, and graceful error recovery on malformed tool arguments
- Fix (useVoiceSession): Wrapped handleFunctionCall body in try/catch to prevent unhandled Promise rejections from JSON.parse failures; narrowed output type cast in response.done to two focused interfaces; added deps comment
- Task 6 (useVoiceSession): Wired tool calling — imports toolDefinitions/executeToolCall, adds handleFunctionCall callback, splits response.done to handle function_call outputs, and injects tools into session.update payload


- Task 2 (useToolCalling): Implemented navigate_to_page tool executor using TDD; dispatches app:navigate events, returns success responses with context-aware suggested_next_action hints for product category pages; 9 tests passing
- Docs: Updated README project structure with all component files; consolidated all environment variables into one section; corrected ENABLE_ELEVENLABS_WIDGET flag name
- Docs: Expanded README with detailed OpenAI Realtime Voice Agent section covering architecture, correct session.update schema, transcript timing fix, and reference guides
- Fix (Navbar): Added X close button to mobile slide-out menu with auto-focus on open; added inert attribute when closed to prevent invisible tab stops
- Fix (OpenAIRealTimeVoiceAgent): Raised floating button and panel above footer (bottom-24)
- Fix (OpenAIRealTimeVoiceAgent): Corrected session.update schema for WebRTC calls API — added required session.type and moved turn_detection/transcription under audio.input; user speech transcripts now appear correctly in chat
- Fix (OpenAIRealTimeVoiceAgent): User transcript bubble now appears immediately as a placeholder (bouncing dots) on speech commit, then fills in with text when transcription completes — resolves ordering issue where agent reply appeared before user message
- Task 9 (Documentation): Updated changelog and README to document OpenAIRealTimeVoiceAgent component, required environment variables, feature control via env flags, and WebRTC/microphone permission notes
- Quality fix (OpenAIRealTimeVoiceAgent): Removed duplicate isVoiceOn state; isConnected is now single source of truth for voice toggle; replaced inline style with Tailwind h-[420px]; added startSession call assertion test (9 tests passing)
- Task 7 (OpenAIRealTimeVoiceAgent UI): Implemented floating voice chat widget component with collapsed icon and expanded panel states; includes voice toggle, transcript display, text input, and status indicator; 8 unit tests passing
- Task 6 (useVoiceSession Hook): Implemented WebRTC peer connection hook for OpenAI Realtime Voice Agent; manages RTC connection lifecycle, audio stream handling, data channel messaging, and status transitions; includes error handling and cleanup on session end

14-APR-2026
- Task 5 (useTranscript Hook): Implemented TDD hook with 6 unit tests; manages conversation transcript state with addUserMessage, appendAssistantDelta, clear, and finaliseAssistantMessage methods; accumulates assistant deltas into single messages
- Task 4 (Ephemeral Token API Route): Implemented POST /api/openai-ephemeral-token route using TDD; calls OpenAI realtime/client_secrets endpoint server-side to generate ephemeral session tokens; all 5 tests passing

12-APR-2026
- Completed scroll-to-product feature: ProductCarousel scrolls to selected products with persistent orange highlight ribbon; page-aware product filtering; E2E testing verified
- Task 4 (scroll-to-product): Enhanced Test 2 with computed style assertions for ribbon visibility - added window.getComputedStyle() checks to verify display property changes from 'none' to 'block' when highlight class is applied; tests fail correctly (expected) until CSS is implemented in Task 5
- Task 4 (scroll-to-product): Fixed highlight ribbon tests for JSDOM compatibility - replaced window.getComputedStyle() checks with toHaveClass() assertions since JSDOM doesn't process Tailwind CSS; tests now verify CSS classes instead of computed display properties
- Task 3 (scroll-to-product): Fixed setTimeout memory leak in ProductCarousel.scrollToProduct - added useRef to track timeout IDs, clear previous timeouts before setting new ones, and clean up on component unmount
- Stage 2: Implemented dynamic product discovery through event-driven architecture - added get_available_products() LLM tool that dispatches app:get-products events and listens for app:products-ready responses; enhanced navigate_to_page with context-aware detection of category pages (/hospital-cover, /extras-cover) that includes suggested_next_action field; added AppEventListener component for vendor-agnostic navigation control; created getProductsForAgent() helper function for consistent product data formatting for LLM consumption
- Fixed ProductCard.test.tsx: updated test queries to handle multiple select links (top and bottom buttons) by using getAllByRole with index
- Task 2 (scroll-to-product): Fixed test quality issues - tests 1 & 2 now actually call window.scrollToProduct() and verify behavior (scrollLeft changed, highlight class added); added beforeEach to isolate window state between tests; added service data to test 2
- Task 2 (scroll-to-product): Added fireEvent import and 4 failing tests for ProductCarousel.scrollToProduct method; tests verify function registration, cleanup on unmount, scrolling behavior, and highlight class application

11-APR-2026
- Added ExtrasProduct/ExtrasService/CoverProduct interfaces and utility functions (getExtrasProducts, getExtrasProductBySlug, toHospitalCoverProduct, toExtrasCoverProduct) to products.ts
- Refactored ProductCard, ProductCarousel, ProductHeader, and ServicesList to use shared CoverProduct interface; updated jest.config.ts moduleNameMapper
- Created extras-cover listing and detail pages (src/app/extras-cover/page.tsx, src/app/extras-cover/[slug]/page.tsx); updated navigation to /extras-cover
- Added Select button at top of ProductCard; fixed service badge width to 80px for consistent layout across ProductCard and ServicesList
- Added data-component attributes to sub-sections in ProductCard, ProductHeader, ServicesList, and Navbar for improved element identification and testability

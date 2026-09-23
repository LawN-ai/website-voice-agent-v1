# Self-Learning Log

Lessons learned during development. Updated continuously as new issues are discovered and resolved.

---

## 22-APR-2026 — Langfuse Observability Integration

### `LangfuseEvent` cannot carry input/output
`asType: 'event'` creates a `LangfuseEvent` whose OTel span ends immediately in the constructor. It has no `update()` method. Calling `obs.update(...)` throws `TypeError: span.update is not a function`.
**Rule:** Use `asType: 'span'`, `'generation'`, or `'tool'` whenever you need to attach `input`/`output` to an observation.

### `startActiveObservation` silently drops session context
`sessionId`, `tags`, and `metadata` passed in the options object to `startActiveObservation` are ignored — only `startTime` and `parentSpanContext` are read. These values must be injected via `propagateAttributes({ sessionId, tags, metadata }, fn)` wrapping the observation call, because they flow through OTel context, not the observation API.

### `LANGFUSE_BASE_URL`, not `LANGFUSE_HOST`
`LangfuseSpanProcessor` reads `LANGFUSE_BASE_URL` from env. Setting `LANGFUSE_HOST` is silently ignored — traces appear to succeed locally but nothing reaches Langfuse cloud.

### OTel packages require `serverExternalPackages` in Next.js
Native Node packages (`@opentelemetry/sdk-trace-node`, `@opentelemetry/context-async-hooks`, `@opentelemetry/api`, `@langfuse/tracing`, `@langfuse/otel`) cannot be bundled by Next.js webpack. They must be listed in `serverExternalPackages` in `next.config.ts`.

### Declare direct imports in `package.json` — don't rely on transitive deps
If you import a package directly (e.g. `@opentelemetry/api`), run `npm install` for it explicitly even if it's already a peer dep of another package. Transitive hoisting is fragile and breaks on version mismatches.

### Read installed package source, not just docs
Runtime bugs in third-party SDKs are fastest resolved by reading `node_modules/<pkg>/dist/index.cjs` directly. Published docs lag behind or omit critical behavioural details. Package source is the ground truth.

---

## 27-APR-2026 — Hook Refactoring Standards

### Single-character and abbreviated variable names are not acceptable
`f`, `dep`, `entry` inside arrow functions communicate nothing to a reader.  
**Rule:** Always use the full semantic name: `field`, `dependencyId`, `configField`. The variable name must answer "what is this thing?" without requiring context.  
**Apply when:** Writing any `.filter()`, `.find()`, `.map()`, `.every()`, `.forEach()` callback, or any `for...of` loop variable.

### Inline logic inside `useMemo` / `useCallback` bodies must be extracted
Chained expressions like `.filter(f => f.required).every(f => (values[f.id] ?? '') !== '' && !errors[f.id])` are not readable inline. A future reader has to parse filter, nullish coalesce, negation, and logical AND simultaneously.  
**Rule:** Extract each distinct logical concern into a named helper function outside the hook. The hook body should read like a sequence of named steps, not an expression tree.  
**Apply when:** Any `useMemo` or `useCallback` body contains more than one chained array method, a nested ternary, or a `setState` updater with more than two lines.

### `setState` updater functions with mutation logic must be extracted
Patterns like `setValues(prev => { const next = {...prev}; for (...) { ... }; return next })` hide meaningful business logic inside a React internals callback.  
**Rule:** Extract the mutation into a named pure function (e.g. `resetDependentFields`, `clearFieldErrors`, `applyFieldError`) that takes the previous state and returns the next state. The `setState` call then becomes a one-liner: `setValues(prev => resetDependentFields(prev, ...))`.  
**Apply when:** Any `setState` updater contains a loop, a conditional delete, or more than a single spread expression.

---

**Date:** 2026-05-03  
**Context:** xAI realtime API — ephemeral token response shape  
**Lesson:** `POST /v1/realtime/client_secrets` returns `client_secret` as a nested object `{ value: "...", expires_at: ... }`, not a plain string. Assuming it is a string causes the WebSocket subprotocol to become `xai-client-secret.[object Object]`, which silently fails the connection with no useful error.  
**Apply when:** Extracting any token or secret field from an xAI (or OpenAI-family) API response to pass as a WebSocket protocol or auth header.  
**Fix/Pattern:** Normalise on the server side: `const token = typeof raw === 'string' ? raw : raw?.value`. Return `{ token: string }` to the browser — never the raw nested object.

---

**Date:** 2026-05-03  
**Context:** XAIRealTimeVoiceAgent/index.tsx — useEffect scrollIntoView  
**Lesson:** jsdom does not implement `Element.scrollIntoView`, so calling `el.scrollIntoView(...)` in a `useEffect` throws `TypeError: ... scrollIntoView is not a function` in any test that renders the expanded panel.  
**Apply when:** Any React component calls `ref.current?.scrollIntoView(...)` or `ref.current.scrollIntoView(...)` inside a `useEffect`.  
**Fix/Pattern:** Guard with a typeof check before calling: `if (el && typeof el.scrollIntoView === 'function') { el.scrollIntoView(...) }`. This is safe in production (all real browsers support it) and silently skips the call in jsdom.

---

**Date:** 2026-09-23  
**Context:** src/app/layout.tsx — ENABLE_* voice agent flags on Azure App Service  
**Lesson:** A server component that reads `process.env` but uses no request-time API (cookies, headers, `connection()`) is statically prerendered during `next build`. The build ran in GitHub Actions with no `.env.local`, so every flag was `undefined` and the voice agents were silently left out of the cached HTML. Azure App Settings (runtime env) were never read. No errors anywhere; the only clue was the `x-nextjs-prerender: 1` / `x-nextjs-cache: HIT` response headers.  
**Apply when:** A feature works locally but is missing after deploy, and it depends on a server-side `process.env` value that is set only in the host's runtime settings (not at build time).  
**Fix/Pattern:** Call `await connection()` (from `next/server`) in the component or layout that reads the env var, which opts it into request-time rendering. Verify: `next build` route table shows `ƒ` instead of `○`, and `curl -D -` on the deployed page has no `x-nextjs-prerender` header.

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

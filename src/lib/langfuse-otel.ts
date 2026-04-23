import { LangfuseSpanProcessor } from '@langfuse/otel'
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node'
import { setLangfuseTracerProvider } from '@langfuse/tracing'
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks'
import { context } from '@opentelemetry/api'

// exportMode: "immediate" exports each span as soon as it ends rather than batching.
// Required in short-lived serverless environments where batch flush may not fire.
export const langfuseSpanProcessor = new LangfuseSpanProcessor({
  exportMode: 'immediate',
})

// Initialise OTel at module load time — not via instrumentation.ts.
// instrumentation.ts register() is never called in Next.js standalone builds.
// Importing this file from the API route guarantees initialisation before any trace.
const tracerProvider = new NodeTracerProvider({
  spanProcessors: [langfuseSpanProcessor],
})

// setLangfuseTracerProvider stores the provider in globalThis[Symbol.for("langfuse")].
// Langfuse checks this FIRST, making it independent of any global OTel provider.
setLangfuseTracerProvider(tracerProvider)

// AsyncLocalStorageContextManager is required for sessionId propagation in v5.
// Without it, the default NoopContextManager silently discards context across
// async/await boundaries, meaning sessionId never appears on spans.
const contextManager = new AsyncLocalStorageContextManager()
contextManager.enable()
context.setGlobalContextManager(contextManager)

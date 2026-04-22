import { langfuseSpanProcessor } from '@/lib/langfuse-otel'
import { startActiveObservation, propagateAttributes } from '@langfuse/tracing'

interface TracePayload {
  type: 'user_input' | 'assistant_output' | 'tool_call'
  sessionId: string
  text?: string
  toolName?: string
  args?: Record<string, unknown>
  result?: string
}

export async function POST(req: Request): Promise<Response> {
  let body: TracePayload
  try {
    body = await req.json() as TracePayload
  } catch {
    return new Response('Invalid JSON', { status: 400 })
  }

  if (!body.sessionId || !body.type) {
    return new Response('Missing required fields: type, sessionId', { status: 400 })
  }

  const env = process.env.LANGFUSE_ENV ?? 'local'
  const agentType = process.env.LANGFUSE_AGENT_TYPE ?? 'gemini-live-voice'
  const model = process.env.LANGFUSE_MODEL ?? ''
  const tags = [env, agentType]
  const metadata = { model }
  const sessionId = body.sessionId

  if (body.type === 'user_input') {
    await propagateAttributes({ sessionId, tags, metadata }, async () => {
      await startActiveObservation(
        'user-input',
        async (obs) => { obs.update({ input: body.text }) },
        { asType: 'span' }
      )
    })
  } else if (body.type === 'assistant_output') {
    await propagateAttributes({ sessionId, tags, metadata }, async () => {
      await startActiveObservation(
        'assistant-output',
        async (obs) => { obs.update({ output: body.text, model }) },
        { asType: 'generation' }
      )
    })
  } else if (body.type === 'tool_call') {
    await propagateAttributes({ sessionId, tags, metadata }, async () => {
      await startActiveObservation(
        body.toolName ?? 'tool-call',
        async (obs) => { obs.update({ input: body.args, output: body.result }) },
        { asType: 'tool' }
      )
    })
  } else {
    return new Response('Unknown event type', { status: 400 })
  }

  await langfuseSpanProcessor.forceFlush()
  return new Response('ok', { status: 200 })
}

import { POST } from './route'

const mockStartActiveObservation = jest.fn()
const mockForceFlush = jest.fn().mockResolvedValue(undefined)

jest.mock('@langfuse/tracing', () => ({
  startActiveObservation: (...args: unknown[]) => mockStartActiveObservation(...args),
}))

jest.mock('@/lib/langfuse-otel', () => ({
  langfuseSpanProcessor: { forceFlush: () => mockForceFlush() },
}))

beforeEach(() => {
  jest.clearAllMocks()
  mockStartActiveObservation.mockImplementation(
    async (_name: string, callback: (span: any) => Promise<void>) => {
      await callback({ update: jest.fn() })
    }
  )
  process.env.LANGFUSE_ENV = 'test'
  process.env.LANGFUSE_AGENT_TYPE = 'gemini-live-voice'
  process.env.LANGFUSE_MODEL = 'gemini-3.1-flash-live-preview'
})

function makeRequest(body: object): Request {
  return new Request('http://localhost/api/langfuse/trace', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('POST /api/langfuse/trace', () => {
  it('returns 200 for user_input type', async () => {
    const res = await POST(makeRequest({ type: 'user_input', sessionId: 'sess-1', text: 'hello' }))
    expect(res.status).toBe(200)
  })

  it('calls startActiveObservation with name "user-input" and asType "event" for user_input', async () => {
    await POST(makeRequest({ type: 'user_input', sessionId: 'sess-1', text: 'hello' }))
    expect(mockStartActiveObservation).toHaveBeenCalledWith(
      'user-input',
      expect.any(Function),
      expect.objectContaining({ asType: 'event', sessionId: 'sess-1' })
    )
  })

  it('calls startActiveObservation with name "assistant-output" and asType "generation" for assistant_output', async () => {
    await POST(makeRequest({ type: 'assistant_output', sessionId: 'sess-1', text: 'Hi there' }))
    expect(mockStartActiveObservation).toHaveBeenCalledWith(
      'assistant-output',
      expect.any(Function),
      expect.objectContaining({ asType: 'generation', sessionId: 'sess-1' })
    )
  })

  it('calls startActiveObservation with toolName and asType "tool" for tool_call', async () => {
    await POST(makeRequest({
      type: 'tool_call',
      sessionId: 'sess-1',
      toolName: 'navigate_to_page',
      args: { page: '/hospital-cover' },
      result: '{"status":"success"}',
    }))
    expect(mockStartActiveObservation).toHaveBeenCalledWith(
      'navigate_to_page',
      expect.any(Function),
      expect.objectContaining({ asType: 'tool', sessionId: 'sess-1' })
    )
  })

  it('includes environment and agent_type in tags', async () => {
    await POST(makeRequest({ type: 'user_input', sessionId: 'sess-1', text: 'hi' }))
    expect(mockStartActiveObservation).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Function),
      expect.objectContaining({ tags: expect.arrayContaining(['test', 'gemini-live-voice']) })
    )
  })

  it('includes model in metadata', async () => {
    await POST(makeRequest({ type: 'user_input', sessionId: 'sess-1', text: 'hi' }))
    expect(mockStartActiveObservation).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Function),
      expect.objectContaining({ metadata: { model: 'gemini-3.1-flash-live-preview' } })
    )
  })

  it('calls forceFlush after the observation', async () => {
    await POST(makeRequest({ type: 'user_input', sessionId: 'sess-1', text: 'hi' }))
    expect(mockForceFlush).toHaveBeenCalled()
  })

  it('sets span input to the user text for user_input', async () => {
    const spanUpdate = jest.fn()
    mockStartActiveObservation.mockImplementationOnce(async (_name: string, callback: (span: any) => Promise<void>) => {
      await callback({ update: spanUpdate })
    })
    await POST(makeRequest({ type: 'user_input', sessionId: 'sess-1', text: 'hello' }))
    expect(spanUpdate).toHaveBeenCalledWith({ input: 'hello' })
  })

  it('sets span output and model for assistant_output', async () => {
    const spanUpdate = jest.fn()
    mockStartActiveObservation.mockImplementationOnce(async (_name: string, callback: (span: any) => Promise<void>) => {
      await callback({ update: spanUpdate })
    })
    await POST(makeRequest({ type: 'assistant_output', sessionId: 'sess-1', text: 'Hi there' }))
    expect(spanUpdate).toHaveBeenCalledWith({ output: 'Hi there', model: 'gemini-3.1-flash-live-preview' })
  })

  it('sets span input/output for tool_call', async () => {
    const spanUpdate = jest.fn()
    mockStartActiveObservation.mockImplementationOnce(async (_name: string, callback: (span: any) => Promise<void>) => {
      await callback({ update: spanUpdate })
    })
    await POST(makeRequest({
      type: 'tool_call',
      sessionId: 'sess-1',
      toolName: 'navigate_to_page',
      args: { page: '/hospital-cover' },
      result: '{"status":"success"}',
    }))
    expect(spanUpdate).toHaveBeenCalledWith({ input: { page: '/hospital-cover' }, output: '{"status":"success"}' })
  })

  it('returns 400 for unknown event type', async () => {
    const res = await POST(makeRequest({ type: 'unknown_type', sessionId: 'sess-1' }))
    expect(res.status).toBe(400)
    expect(mockStartActiveObservation).not.toHaveBeenCalled()
  })
})

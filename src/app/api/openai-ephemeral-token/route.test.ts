import { POST } from './route'

const originalFetch = global.fetch

// Mock Response.json if not available in test environment
if (typeof Response === 'undefined') {
  (global as any).Response = {
    json: (data: unknown, init?: ResponseInit) => {
      return {
        status: init?.status || 200,
        json: async () => data,
      }
    },
  }
}

describe('POST /api/openai-ephemeral-token', () => {
  beforeEach(() => {
    process.env.OPENAI_REALTIME_MODEL = 'gpt-realtime-1.5'
  })

  afterEach(() => {
    global.fetch = originalFetch
    delete process.env.OPENAI_API_KEY
    delete process.env.OPENAI_REALTIME_MODEL
  })

  it('returns 500 when OPENAI_API_KEY is not set', async () => {
    delete process.env.OPENAI_API_KEY
    const response = await POST()
    expect(response.status).toBe(500)
    const body = await response.json()
    expect(body.error).toBe('OPENAI_API_KEY not configured')
  })

  it('returns 500 when OPENAI_REALTIME_MODEL is not set', async () => {
    process.env.OPENAI_API_KEY = 'test-key'
    delete process.env.OPENAI_REALTIME_MODEL
    const response = await POST()
    expect(response.status).toBe(500)
    const body = await response.json()
    expect(body.error).toBe('OPENAI_REALTIME_MODEL not configured')
  })

  it('passes the model from env nested inside session body', async () => {
    process.env.OPENAI_API_KEY = 'test-key'
    process.env.OPENAI_REALTIME_MODEL = 'gpt-realtime-1.5'
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ value: 'ek_test_123' }),
    } as unknown as Response)
    global.fetch = mockFetch

    await POST()

    const body = JSON.parse(mockFetch.mock.calls[0][1].body as string)
    expect(body.session.model).toBe('gpt-realtime-1.5')
    expect(body.session.type).toBe('realtime')
  })

  it('returns the ephemeral token value on success', async () => {
    process.env.OPENAI_API_KEY = 'test-key'
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ value: 'ek_test_123' }),
    } as unknown as Response)

    const response = await POST()
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.value).toBe('ek_test_123')
  })

  it('returns the upstream error status when OpenAI call fails', async () => {
    process.env.OPENAI_API_KEY = 'test-key'
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
    } as unknown as Response)

    const response = await POST()
    expect(response.status).toBe(401)
    const body = await response.json()
    expect(body.error).toBe('Failed to create session')
  })
})

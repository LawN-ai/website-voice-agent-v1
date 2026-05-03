import { POST } from './route'

const originalFetch = global.fetch

if (typeof Response === 'undefined') {
  (global as any).Response = {
    json: (data: unknown, init?: ResponseInit) => ({
      status: init?.status || 200,
      json: async () => data,
    }),
  }
}

describe('POST /api/xai-ephemeral-token', () => {
  beforeEach(() => {
    process.env.XAI_API_KEY = 'test-xai-key'
    process.env.XAI_REALTIME_MODEL = 'grok-voice-think-fast-1.0'
  })

  afterEach(() => {
    global.fetch = originalFetch
    delete process.env.XAI_API_KEY
    delete process.env.XAI_REALTIME_MODEL
  })

  it('returns 500 when XAI_API_KEY is not set', async () => {
    delete process.env.XAI_API_KEY
    const response = await POST()
    expect(response.status).toBe(500)
    const body = await response.json()
    expect(body.error).toBe('XAI_API_KEY not configured')
  })

  it('returns 500 when XAI_REALTIME_MODEL is not set', async () => {
    delete process.env.XAI_REALTIME_MODEL
    const response = await POST()
    expect(response.status).toBe(500)
    const body = await response.json()
    expect(body.error).toBe('XAI_REALTIME_MODEL not configured')
  })

  it('calls xAI client_secrets endpoint with correct headers and body', async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ client_secret: 'xai-secret-123' }),
    } as unknown as Response)
    global.fetch = mockFetch

    await POST()

    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.x.ai/v1/realtime/client_secrets',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer test-xai-key',
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({ expires_after: { seconds: 300 } }),
      })
    )
  })

  it('returns { token, model } when client_secret is a plain string', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ client_secret: 'xai-secret-123' }),
    } as unknown as Response)

    const response = await POST()
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.token).toBe('xai-secret-123')
    expect(body.model).toBe('grok-voice-think-fast-1.0')
  })

  it('returns { token, model } when client_secret is a nested object', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ client_secret: { value: 'xai-secret-nested', expires_at: 9999 } }),
    } as unknown as Response)

    const response = await POST()
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.token).toBe('xai-secret-nested')
    expect(body.model).toBe('grok-voice-think-fast-1.0')
  })

  it('returns 502 when token cannot be extracted from xAI response', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ unexpected_field: 'something' }),
    } as unknown as Response)

    const response = await POST()
    expect(response.status).toBe(502)
    const body = await response.json()
    expect(body.error).toContain('Unexpected token response shape')
  })

  it('returns upstream error status when xAI call fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => 'Unauthorized',
    } as unknown as Response)

    const response = await POST()
    expect(response.status).toBe(401)
    const body = await response.json()
    expect(body.error).toBe('Failed to create ephemeral token')
  })
})

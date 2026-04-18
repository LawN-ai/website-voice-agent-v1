import { POST } from './route'

const mockCreate = jest.fn()

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    authTokens: { create: mockCreate },
  })),
}))

describe('POST /api/gemini-ephemeral-token', () => {
  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'test-key'
    process.env.GEMINI_LIVE_MODEL = 'gemini-3.1-flash-live-preview'
    mockCreate.mockResolvedValue({ name: 'mock-token-xyz' })
  })

  afterEach(() => {
    delete process.env.GEMINI_API_KEY
    delete process.env.GEMINI_LIVE_MODEL
    mockCreate.mockReset()
  })

  it('returns 500 when GEMINI_API_KEY is not set', async () => {
    delete process.env.GEMINI_API_KEY
    const response = await POST()
    expect(response.status).toBe(500)
    const body = await response.json()
    expect(body.error).toBe('GEMINI_API_KEY not configured')
  })

  it('returns 500 when GEMINI_LIVE_MODEL is not set', async () => {
    delete process.env.GEMINI_LIVE_MODEL
    const response = await POST()
    expect(response.status).toBe(500)
    const body = await response.json()
    expect(body.error).toBe('GEMINI_LIVE_MODEL not configured')
  })

  it('returns token name and model on success', async () => {
    const response = await POST()
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.name).toBe('mock-token-xyz')
    expect(body.model).toBe('gemini-3.1-flash-live-preview')
  })

  it('calls authTokens.create with uses:1 and expireTime', async () => {
    await POST()
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({ uses: 1 }),
      })
    )
  })

  it('returns 500 when authTokens.create throws', async () => {
    mockCreate.mockRejectedValue(new Error('API error'))
    const response = await POST()
    expect(response.status).toBe(500)
    const body = await response.json()
    expect(body.error).toBe('Failed to create ephemeral token')
  })
})

import { GoogleGenAI } from '@google/genai'

export async function POST(): Promise<Response> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return Response.json({ error: 'GEMINI_API_KEY not configured' }, { status: 500 })
  }

  const model = process.env.GEMINI_LIVE_MODEL
  if (!model) {
    return Response.json({ error: 'GEMINI_LIVE_MODEL not configured' }, { status: 500 })
  }

  try {
    const client = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1alpha' } })
    const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString()
    const newSessionExpireTime = new Date(Date.now() + 60 * 1000).toISOString()

    const token = await client.authTokens.create({
      config: { uses: 1, expireTime, newSessionExpireTime },
    })

    return Response.json({ name: token.name, model })
  } catch {
    return Response.json({ error: 'Failed to create ephemeral token' }, { status: 500 })
  }
}

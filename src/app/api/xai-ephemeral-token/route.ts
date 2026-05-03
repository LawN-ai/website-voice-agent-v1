export async function POST(): Promise<Response> {
  const apiKey = process.env.XAI_API_KEY
  if (!apiKey) {
    return Response.json({ error: 'XAI_API_KEY not configured' }, { status: 500 })
  }

  const model = process.env.XAI_REALTIME_MODEL
  if (!model) {
    return Response.json({ error: 'XAI_REALTIME_MODEL not configured' }, { status: 500 })
  }

  const upstream = await fetch('https://api.x.ai/v1/realtime/client_secrets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ expires_after: { seconds: 300 } }),
  })

  if (!upstream.ok) {
    const body = await upstream.text()
    console.error(`[xai-ephemeral-token] xAI returned ${upstream.status}: ${body}`)
    return Response.json({ error: 'Failed to create ephemeral token', detail: body }, { status: upstream.status })
  }

  const data = await upstream.json() as Record<string, unknown>
  console.log('[xai-ephemeral-token] upstream response:', JSON.stringify(data))

  // xAI may return client_secret as a nested object { value, expires_at } or as a plain string
  const rawSecret = data.client_secret
  const token = typeof rawSecret === 'string'
    ? rawSecret
    : (rawSecret as Record<string, unknown> | null)?.value as string | undefined

  if (!token) {
    console.error('[xai-ephemeral-token] could not extract token from response:', JSON.stringify(data))
    return Response.json({ error: 'Unexpected token response shape from xAI' }, { status: 502 })
  }

  return Response.json({ token, model })
}

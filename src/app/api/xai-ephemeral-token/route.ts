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
    return Response.json({ error: 'Failed to create ephemeral token' }, { status: upstream.status })
  }

  const data = await upstream.json()
  return Response.json({ ...data, model })
}

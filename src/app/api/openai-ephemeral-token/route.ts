export async function POST(): Promise<Response> {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    return Response.json({ error: 'OPENAI_API_KEY not configured' }, { status: 500 })
  }

  const model = process.env.OPENAI_REALTIME_MODEL
  if (!model) {
    return Response.json({ error: 'OPENAI_REALTIME_MODEL not configured' }, { status: 500 })
  }

  const upstream = await fetch('https://api.openai.com/v1/realtime/client_secrets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      session: {
        type: 'realtime',
        model,
        audio: { output: { voice: 'marin' } },
      },
    }),
  })

  if (!upstream.ok) {
    return Response.json({ error: 'Failed to create session' }, { status: upstream.status })
  }

  const data = await upstream.json()
  return Response.json(data)
}

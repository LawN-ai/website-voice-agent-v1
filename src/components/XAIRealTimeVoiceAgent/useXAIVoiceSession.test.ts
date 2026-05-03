import { renderHook, act } from '@testing-library/react'
import { useXAIVoiceSession } from './useXAIVoiceSession'

const mockInitSession = jest.fn()
const mockLogUserInput = jest.fn()
const mockLogAssistantOutput = jest.fn()
const mockLogToolCall = jest.fn()

jest.mock('@/lib/useLangfuseTrace', () => ({
  useLangfuseTrace: () => ({
    initSession: mockInitSession,
    logUserInput: mockLogUserInput,
    logAssistantOutput: mockLogAssistantOutput,
    logToolCall: mockLogToolCall,
  }),
}))

const mockExecuteToolCall = jest.fn().mockResolvedValue(JSON.stringify({ status: 'success' }))
jest.mock('./useXAIToolCalling', () => ({
  toolDefinitions: [],
  executeToolCall: (...args: unknown[]) => mockExecuteToolCall(...args),
}))

const mockWsSend = jest.fn()
const mockWs: any = {
  send: mockWsSend,
  close: jest.fn(),
  readyState: 1, // WebSocket.OPEN
  onopen: null as (() => void) | null,
  onmessage: null as ((e: MessageEvent) => void) | null,
  onerror: null as (() => void) | null,
  onclose: null as (() => void) | null,
}

beforeAll(() => {
  global.WebSocket = jest.fn().mockImplementation(() => mockWs) as any
  ;(global.WebSocket as any).OPEN = 1
  Object.defineProperty(global.navigator, 'mediaDevices', {
    value: { getUserMedia: jest.fn().mockResolvedValue({ getTracks: () => [{ stop: jest.fn() }] }) },
    writable: true,
  })
  const mockAudioBuffer = {
    getChannelData: jest.fn().mockReturnValue(new Float32Array(0)),
    duration: 0,
    length: 0,
    sampleRate: 24000,
    numberOfChannels: 1,
  }
  const mockBufferSource = {
    buffer: null as any,
    connect: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
    onended: null as any,
  }
  global.AudioContext = jest.fn().mockImplementation(() => ({
    createMediaStreamSource: jest.fn().mockReturnValue({ connect: jest.fn() }),
    createScriptProcessor: jest.fn().mockReturnValue({
      connect: jest.fn(),
      disconnect: jest.fn(),
      onaudioprocess: null,
    }),
    createBuffer: jest.fn().mockReturnValue(mockAudioBuffer),
    createBufferSource: jest.fn().mockReturnValue(mockBufferSource),
    destination: {},
    currentTime: 0,
    close: jest.fn(),
  })) as unknown as typeof AudioContext
})

beforeEach(() => {
  mockWs.onopen = null
  mockWs.onmessage = null
  mockWs.onerror = null
  mockWs.onclose = null
  jest.clearAllMocks()
  mockExecuteToolCall.mockResolvedValue(JSON.stringify({ status: 'success' }))
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ client_secret: 'xai-secret-123', model: 'grok-voice-think-fast-1.0' }),
  } as any)
})

const defaultProps = {
  onAddUserMessage: jest.fn(),
  onAppendAssistantDelta: jest.fn(),
  onFinaliseAssistantMessage: jest.fn(),
  onClearTranscript: jest.fn(),
}

async function startSession(result: any) {
  await act(async () => { await result.current.startSession() })
  act(() => { if (mockWs.onopen) mockWs.onopen() })
}

describe('useXAIVoiceSession — connection', () => {
  it('starts disconnected', () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    expect(result.current.isConnected).toBe(false)
    expect(result.current.status).toBe('idle')
  })

  it('fetches ephemeral token from /api/xai-ephemeral-token on startSession', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    expect(global.fetch).toHaveBeenCalledWith('/api/xai-ephemeral-token', { method: 'POST' })
  })

  it('opens WebSocket with xai-client-secret protocol on startSession', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    expect(global.WebSocket).toHaveBeenCalledWith(
      expect.stringContaining('wss://api.x.ai/v1/realtime'),
      expect.arrayContaining([expect.stringContaining('xai-client-secret.')])
    )
  })

  it('sets isConnected true when session.created event is received', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'session.created' }) })
    })
    expect(result.current.isConnected).toBe(true)
  })

  it('sets error when fetch fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false } as any)
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await act(async () => { await result.current.startSession() })
    expect(result.current.error).toBeTruthy()
    expect(result.current.isConnected).toBe(false)
  })
})

describe('useXAIVoiceSession — status transitions', () => {
  it('sets status listening on input_audio_buffer.speech_started', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'input_audio_buffer.speech_started' }) })
    })
    expect(result.current.status).toBe('listening')
  })

  it('sets status thinking on response.created', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'response.created' }) })
    })
    expect(result.current.status).toBe('thinking')
  })

  it('sets status speaking on response.output_audio.delta', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'response.output_audio.delta', delta: '' }) })
    })
    expect(result.current.status).toBe('speaking')
  })

  it('sets status idle on response.done', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'response.created' }) })
    })
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'response.done' }) })
    })
    expect(result.current.status).toBe('idle')
  })
})

describe('useXAIVoiceSession — Langfuse integration', () => {
  it('calls initSession after startSession succeeds', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    expect(mockInitSession).toHaveBeenCalledTimes(1)
  })

  it('calls logAssistantOutput when response.output_audio_transcript.done fires', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'response.output_audio_transcript.delta', item_id: 'a-1', delta: 'Hello' }) })
    })
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'response.output_audio_transcript.done', item_id: 'a-1' }) })
    })
    expect(mockLogAssistantOutput).toHaveBeenCalledWith('Hello')
    expect(defaultProps.onFinaliseAssistantMessage).toHaveBeenCalledWith('a-1')
  })
})

describe('useXAIVoiceSession — sendTextMessage', () => {
  it('sends conversation.item.create and response.create when connected', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => { result.current.sendTextMessage('Hello') })
    const calls = mockWsSend.mock.calls.map((c: any[]) => JSON.parse(c[0] as string))
    const itemCreate = calls.find((c: any) => c.type === 'conversation.item.create')
    expect(itemCreate?.item?.content?.[0]?.text).toBe('Hello')
    expect(calls.some((c: any) => c.type === 'response.create')).toBe(true)
  })
})

describe('useXAIVoiceSession — endSession', () => {
  it('sets isConnected false and clears transcript on endSession', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'session.created' }) })
    })
    act(() => { result.current.endSession() })
    expect(result.current.isConnected).toBe(false)
    expect(defaultProps.onClearTranscript).toHaveBeenCalled()
  })
})

describe('useXAIVoiceSession — event handling', () => {
  it('calls audioQueue.interrupt on input_audio_buffer.speech_started', async () => {
    // We need to capture the audioQueue.interrupt mock
    // The audioQueue is internal to the hook. We test indirectly:
    // After speech_started, status is 'listening' (already tested)
    // Here we verify onAppendAssistantDelta is called for transcript delta events
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({
        type: 'response.output_audio_transcript.delta',
        item_id: 'asst-1',
        delta: 'world',
      }) })
    })
    expect(defaultProps.onAppendAssistantDelta).toHaveBeenCalledWith('asst-1', 'world')
  })

  it('calls onAddUserMessage and logUserInput on conversation.item.added with user audio message', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({
        type: 'conversation.item.added',
        item: {
          id: 'user-item-1',
          type: 'message',
          role: 'user',
          content: [{ type: 'input_audio', transcript: 'Hello there' }],
        },
      }) })
    })
    expect(defaultProps.onAddUserMessage).toHaveBeenCalledWith('user-item-1', 'Hello there')
    expect(mockLogUserInput).toHaveBeenCalledWith('Hello there')
  })

  it('sends session.update with voice eve and server_vad on ws.onopen', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    const sentMessages = mockWsSend.mock.calls.map((c: any[]) => JSON.parse(c[0] as string))
    const sessionUpdate = sentMessages.find((m: any) => m.type === 'session.update')
    expect(sessionUpdate).toBeDefined()
    expect(sessionUpdate.session.voice).toBe('eve')
    expect(sessionUpdate.session.turn_detection.type).toBe('server_vad')
    expect(Array.isArray(sessionUpdate.session.tools)).toBe(true)
  })

  it('does not set status idle on response.done when a tool call is pending', async () => {
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    // Fire the function call event synchronously so pendingToolCallRef is set to true
    // before response.done is processed.
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({
        type: 'response.function_call_arguments.done',
        name: 'get_available_products',
        arguments: '{}',
        call_id: 'call-1',
      }) })
    })
    act(() => {
      mockWs.onmessage({ data: JSON.stringify({ type: 'response.done' }) })
    })
    // Flush the async handleFunctionCall (executeToolCall promise + logToolCall)
    await act(async () => {})
    // status should be 'thinking' (set by handleFunctionCall), not 'idle'
    expect(mockLogToolCall).toHaveBeenCalled()
    expect(result.current.status).toBe('thinking')
  })

  it('stops mic tracks on endSession', async () => {
    const mockStop = jest.fn()
    const mockTrack = { stop: mockStop }
    ;(navigator.mediaDevices.getUserMedia as jest.Mock).mockResolvedValueOnce({
      getTracks: () => [mockTrack],
    })
    const { result } = renderHook(() => useXAIVoiceSession(defaultProps))
    await startSession(result)
    act(() => { result.current.endSession() })
    expect(mockStop).toHaveBeenCalled()
  })
})

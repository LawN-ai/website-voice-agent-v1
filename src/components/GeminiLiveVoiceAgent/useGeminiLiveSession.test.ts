import { renderHook, act, waitFor } from '@testing-library/react'
import { useGeminiLiveSession } from './useGeminiLiveSession'

const mockSendRealtimeInput = jest.fn()
const mockSendToolResponse = jest.fn()
const mockClose = jest.fn()
const mockConnect = jest.fn()

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    live: { connect: mockConnect },
  })),
}))

jest.mock('./useAudioQueue', () => ({
  useAudioQueue: () => ({
    enqueue: jest.fn(),
    interrupt: jest.fn(),
  }),
}))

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

const mockSession = {
  sendRealtimeInput: mockSendRealtimeInput,
  sendToolResponse: mockSendToolResponse,
  close: mockClose,
}

const mockGetUserMedia = jest.fn().mockResolvedValue({
  getTracks: () => [{ stop: jest.fn() }],
})

beforeAll(() => {
  Object.defineProperty(global.navigator, 'mediaDevices', {
    value: { getUserMedia: mockGetUserMedia },
    writable: true,
  })

  global.AudioContext = jest.fn().mockImplementation(() => ({
    createMediaStreamSource: jest.fn().mockReturnValue({
      connect: jest.fn(),
    }),
    createScriptProcessor: jest.fn().mockReturnValue({
      connect: jest.fn(),
      disconnect: jest.fn(),
      onaudioprocess: null,
    }),
    destination: {},
    close: jest.fn(),
    sampleRate: 16000,
  })) as unknown as typeof AudioContext
})

function makeProps() {
  return {
    onAddUserMessage: jest.fn(),
    onAppendAssistantDelta: jest.fn(),
    onFinaliseAssistantMessage: jest.fn(),
    onClearTranscript: jest.fn(),
  }
}

beforeEach(() => {
  jest.clearAllMocks()
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ name: 'mock-token', model: 'gemini-3.1-flash-live-preview' }),
  }) as unknown as typeof fetch

  mockConnect.mockImplementation(({ callbacks }: any) => {
    // Simulate async open
    setTimeout(() => callbacks.onopen?.(), 0)
    return Promise.resolve(mockSession)
  })
})

describe('useGeminiLiveSession', () => {
  it('starts with isConnected=false and status=idle', () => {
    const { result } = renderHook(() => useGeminiLiveSession(makeProps()))
    expect(result.current.isConnected).toBe(false)
    expect(result.current.status).toBe('idle')
  })

  it('sets error and stays disconnected when token fetch fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false }) as unknown as typeof fetch
    const { result } = renderHook(() => useGeminiLiveSession(makeProps()))
    await act(async () => { await result.current.startSession() })
    expect(result.current.isConnected).toBe(false)
    expect(result.current.error).toBe('Failed to get ephemeral token')
  })

  it('sets error and stays disconnected when mic permission is denied', async () => {
    mockGetUserMedia.mockRejectedValueOnce(new Error('Permission denied'))
    const { result } = renderHook(() => useGeminiLiveSession(makeProps()))
    await act(async () => { await result.current.startSession() })
    expect(result.current.isConnected).toBe(false)
    expect(result.current.error).toBe('Permission denied')
  })

  it('sets isConnected=true and status=listening after successful startSession', async () => {
    const { result } = renderHook(() => useGeminiLiveSession(makeProps()))
    await act(async () => { await result.current.startSession() })
    await waitFor(() => expect(result.current.isConnected).toBe(true))
    expect(result.current.status).toBe('listening')
  })

  it('endSession resets state and clears transcript', async () => {
    const props = makeProps()
    const { result } = renderHook(() => useGeminiLiveSession(props))
    await act(async () => { await result.current.startSession() })
    await waitFor(() => expect(result.current.isConnected).toBe(true))
    act(() => { result.current.endSession() })
    expect(result.current.isConnected).toBe(false)
    expect(result.current.status).toBe('idle')
    expect(result.current.error).toBeNull()
    expect(props.onClearTranscript).toHaveBeenCalled()
  })

  it('sendTextMessage calls sendRealtimeInput with text and adds user message', async () => {
    const props = makeProps()
    const { result } = renderHook(() => useGeminiLiveSession(props))
    await act(async () => { await result.current.startSession() })
    await waitFor(() => expect(result.current.isConnected).toBe(true))
    act(() => { result.current.sendTextMessage('Hello Gemini') })
    expect(mockSendRealtimeInput).toHaveBeenCalledWith({ text: 'Hello Gemini' })
    expect(props.onAddUserMessage).toHaveBeenCalledWith(expect.any(String), 'Hello Gemini')
  })

  it('sendTextMessage does nothing when not connected', () => {
    const props = makeProps()
    const { result } = renderHook(() => useGeminiLiveSession(props))
    act(() => { result.current.sendTextMessage('Hello') })
    expect(mockSendRealtimeInput).not.toHaveBeenCalled()
  })

  it('calls logUserInput when inputTranscription fires', async () => {
    const props = makeProps()
    const { result } = renderHook(() => useGeminiLiveSession(props))
    await act(async () => { await result.current.startSession() })
    await waitFor(() => expect(result.current.isConnected).toBe(true))

    const onmessage = mockConnect.mock.calls[0][0].callbacks.onmessage
    act(() => {
      onmessage({
        serverContent: { inputTranscription: { text: 'What plans do you have?' } },
      })
    })

    expect(mockLogUserInput).toHaveBeenCalledWith('What plans do you have?')
  })

  it('calls logAssistantOutput on turnComplete with accumulated text', async () => {
    const props = makeProps()
    const { result } = renderHook(() => useGeminiLiveSession(props))
    await act(async () => { await result.current.startSession() })
    await waitFor(() => expect(result.current.isConnected).toBe(true))

    const onmessage = mockConnect.mock.calls[0][0].callbacks.onmessage
    act(() => {
      onmessage({ serverContent: { outputTranscription: { text: 'We have Bronze ' } } })
      onmessage({ serverContent: { outputTranscription: { text: 'and Silver plans.' } } })
      onmessage({ serverContent: { turnComplete: true } })
    })

    expect(mockLogAssistantOutput).toHaveBeenCalledWith('We have Bronze and Silver plans.')
  })
})

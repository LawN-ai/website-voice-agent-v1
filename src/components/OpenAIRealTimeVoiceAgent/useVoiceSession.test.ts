import { renderHook, act, waitFor } from '@testing-library/react'
import { useVoiceSession } from './useVoiceSession'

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

const mockDcSend = jest.fn()
const mockDc: any = { send: mockDcSend, readyState: 'open', onmessage: null, onopen: null }
const mockPc: any = {
  ontrack: null,
  addTrack: jest.fn(),
  createDataChannel: jest.fn().mockReturnValue(mockDc),
  createOffer: jest.fn().mockResolvedValue({ sdp: 'offer-sdp' }),
  setLocalDescription: jest.fn().mockResolvedValue(undefined),
  setRemoteDescription: jest.fn().mockResolvedValue(undefined),
  getSenders: jest.fn().mockReturnValue([]),
  close: jest.fn(),
}

beforeAll(() => {
  Object.defineProperty(global.navigator, 'mediaDevices', {
    value: { getUserMedia: jest.fn().mockResolvedValue({ getTracks: () => [{ stop: jest.fn() }] }) },
    writable: true,
  })
  global.RTCPeerConnection = jest.fn().mockImplementation(() => mockPc) as any
})

beforeEach(() => {
  jest.clearAllMocks()
  global.fetch = jest.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ value: 'test-ephemeral-key' }) } as any)
    .mockResolvedValue({ ok: true, text: async () => 'answer-sdp' } as any)
})

const defaultProps = {
  onAddUserPlaceholder: jest.fn(),
  onAddUserMessage: jest.fn(),
  onAppendAssistantDelta: jest.fn(),
  onFinaliseAssistantMessage: jest.fn(),
  onClearTranscript: jest.fn(),
}

async function startSession(result: any) {
  await act(async () => { await result.current.startSession() })
  act(() => { if (mockDc.onopen) mockDc.onopen() })
}

describe('useVoiceSession — Langfuse integration', () => {
  it('calls initSession after startSession succeeds', async () => {
    const { result } = renderHook(() => useVoiceSession(defaultProps))
    await startSession(result)
    expect(mockInitSession).toHaveBeenCalledTimes(1)
  })

  it('calls logUserInput when input audio transcription completes', async () => {
    const { result } = renderHook(() => useVoiceSession(defaultProps))
    await startSession(result)

    act(() => {
      mockDc.onmessage({
        data: JSON.stringify({
          type: 'conversation.item.input_audio_transcription.completed',
          item_id: 'item-1',
          transcript: 'What plans do you have?',
        }),
      })
    })

    expect(mockLogUserInput).toHaveBeenCalledWith('What plans do you have?')
  })
})

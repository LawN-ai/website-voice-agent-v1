import { renderHook, act } from '@testing-library/react'
import { useXAIAudioQueue } from './useXAIAudioQueue'

const mockSourceNode = {
  connect: jest.fn(),
  start: jest.fn(),
  stop: jest.fn(),
  buffer: null as AudioBuffer | null,
  onended: null as (() => void) | null,
}

const mockAudioBuffer = {
  getChannelData: jest.fn().mockReturnValue(new Float32Array(100)),
  duration: 100 / 24000,
  length: 100,
  sampleRate: 24000,
  numberOfChannels: 1,
}

const mockAudioContext = {
  createBuffer: jest.fn().mockReturnValue(mockAudioBuffer),
  createBufferSource: jest.fn().mockReturnValue(mockSourceNode),
  destination: {} as AudioDestinationNode,
  currentTime: 0,
  close: jest.fn(),
}

beforeAll(() => {
  global.AudioContext = jest.fn().mockImplementation(() => mockAudioContext) as unknown as typeof AudioContext
})

beforeEach(() => {
  jest.clearAllMocks()
  mockAudioContext.currentTime = 0
  mockAudioContext.createBuffer.mockReturnValue(mockAudioBuffer)
  mockAudioContext.createBufferSource.mockReturnValue({ ...mockSourceNode, onended: null })
})

function silentPcmBase64(samples = 100): string {
  const int16 = new Int16Array(samples)
  const uint8 = new Uint8Array(int16.buffer)
  let binary = ''
  for (let i = 0; i < uint8.length; i++) binary += String.fromCharCode(uint8[i])
  return btoa(binary)
}

describe('useXAIAudioQueue', () => {
  it('does not create AudioContext until enqueue is called', () => {
    renderHook(() => useXAIAudioQueue())
    expect(global.AudioContext).not.toHaveBeenCalled()
  })

  it('creates AudioContext with sampleRate 24000 on first enqueue', () => {
    const { result } = renderHook(() => useXAIAudioQueue())
    act(() => { result.current.enqueue(silentPcmBase64()) })
    expect(global.AudioContext).toHaveBeenCalledWith({ sampleRate: 24000 })
  })

  it('creates a buffer source and calls start on enqueue', () => {
    const { result } = renderHook(() => useXAIAudioQueue())
    act(() => { result.current.enqueue(silentPcmBase64()) })
    expect(mockAudioContext.createBufferSource).toHaveBeenCalled()
    expect(mockSourceNode.start).toHaveBeenCalled()
  })

  it('schedules second chunk after first chunk ends', () => {
    const { result } = renderHook(() => useXAIAudioQueue())
    act(() => { result.current.enqueue(silentPcmBase64()) })
    const firstStartTime = mockSourceNode.start.mock.calls[0][0] as number
    act(() => { result.current.enqueue(silentPcmBase64()) })
    const secondStartTime = mockSourceNode.start.mock.calls[1][0] as number
    expect(secondStartTime).toBeCloseTo(firstStartTime + 100 / 24000, 10)
  })

  it('interrupt stops all queued source nodes', () => {
    const source1 = { connect: jest.fn(), start: jest.fn(), stop: jest.fn(), buffer: null, onended: null }
    const source2 = { connect: jest.fn(), start: jest.fn(), stop: jest.fn(), buffer: null, onended: null }
    mockAudioContext.createBufferSource
      .mockReturnValueOnce(source1)
      .mockReturnValueOnce(source2)

    const { result } = renderHook(() => useXAIAudioQueue())
    act(() => { result.current.enqueue(silentPcmBase64()) })
    act(() => { result.current.enqueue(silentPcmBase64()) })
    act(() => { result.current.interrupt() })

    expect(source1.stop).toHaveBeenCalled()
    expect(source2.stop).toHaveBeenCalled()
  })

  it('interrupt does not throw when no audio has been enqueued', () => {
    const { result } = renderHook(() => useXAIAudioQueue())
    expect(() => act(() => { result.current.interrupt() })).not.toThrow()
  })
})

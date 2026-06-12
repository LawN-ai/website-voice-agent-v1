import { renderHook, act } from '@testing-library/react'
import { useXAITranscript } from './useXAITranscript'

describe('useXAITranscript', () => {
  it('starts with empty messages', () => {
    const { result } = renderHook(() => useXAITranscript())
    expect(result.current.messages).toEqual([])
  })

  it('adds a user message', () => {
    const { result } = renderHook(() => useXAITranscript())
    act(() => { result.current.addUserMessage('u-1', 'Hello') })
    expect(result.current.messages).toEqual([
      { id: 'u-1', role: 'user', text: 'Hello' },
    ])
  })

  it('creates a new assistant message on first delta', () => {
    const { result } = renderHook(() => useXAITranscript())
    act(() => { result.current.appendAssistantDelta('a-1', 'Hi') })
    expect(result.current.messages).toEqual([
      { id: 'a-1', role: 'assistant', text: 'Hi' },
    ])
  })

  it('accumulates deltas onto the same assistant message', () => {
    const { result } = renderHook(() => useXAITranscript())
    act(() => { result.current.appendAssistantDelta('a-1', 'Hello') })
    act(() => { result.current.appendAssistantDelta('a-1', ' world') })
    expect(result.current.messages).toHaveLength(1)
    expect(result.current.messages[0].text).toBe('Hello world')
  })

  it('preserves message order across roles', () => {
    const { result } = renderHook(() => useXAITranscript())
    act(() => { result.current.addUserMessage('u-1', 'Hello') })
    act(() => { result.current.appendAssistantDelta('a-1', 'Hi') })
    act(() => { result.current.addUserMessage('u-2', 'Thanks') })
    expect(result.current.messages).toHaveLength(3)
    expect(result.current.messages.map(m => m.role)).toEqual(['user', 'assistant', 'user'])
  })

  it('clears all messages', () => {
    const { result } = renderHook(() => useXAITranscript())
    act(() => { result.current.addUserMessage('u-1', 'Hello') })
    act(() => { result.current.clear() })
    expect(result.current.messages).toEqual([])
  })
})

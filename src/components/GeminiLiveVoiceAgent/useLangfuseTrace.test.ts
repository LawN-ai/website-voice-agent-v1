import { renderHook, act } from '@testing-library/react'
import { useLangfuseTrace } from './useLangfuseTrace'

beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true }) as unknown as typeof fetch
  jest.spyOn(globalThis.crypto, 'randomUUID').mockReturnValue('test-uuid-1234' as any)
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('useLangfuseTrace', () => {
  it('does not call fetch before initSession is called', () => {
    const { result } = renderHook(() => useLangfuseTrace())
    act(() => { result.current.logUserInput('hello') })
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('initSession generates a sessionId', () => {
    const { result } = renderHook(() => useLangfuseTrace())
    act(() => { result.current.initSession() })
    act(() => { result.current.logUserInput('hello') })
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/langfuse/trace',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"sessionId":"test-uuid-1234"'),
      })
    )
  })

  it('logUserInput fires POST with type user_input and text', () => {
    const { result } = renderHook(() => useLangfuseTrace())
    act(() => { result.current.initSession() })
    act(() => { result.current.logUserInput('what plans do you have?') })
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/langfuse/trace',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"type":"user_input"'),
      })
    )
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/langfuse/trace',
      expect.objectContaining({
        body: expect.stringContaining('"text":"what plans do you have?"'),
      })
    )
  })

  it('logAssistantOutput fires POST with type assistant_output and text', () => {
    const { result } = renderHook(() => useLangfuseTrace())
    act(() => { result.current.initSession() })
    act(() => { result.current.logAssistantOutput('We have Bronze and Silver plans.') })
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/langfuse/trace',
      expect.objectContaining({
        body: expect.stringContaining('"type":"assistant_output"'),
      })
    )
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/langfuse/trace',
      expect.objectContaining({
        body: expect.stringContaining('"text":"We have Bronze and Silver plans."'),
      })
    )
  })

  it('logToolCall fires POST with type tool_call, toolName, args, and result', () => {
    const { result } = renderHook(() => useLangfuseTrace())
    act(() => { result.current.initSession() })
    act(() => {
      result.current.logToolCall(
        'navigate_to_page',
        { page: '/hospital-cover' },
        '{"status":"success"}'
      )
    })
    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body)
    expect(body.type).toBe('tool_call')
    expect(body.toolName).toBe('navigate_to_page')
    expect(body.args).toEqual({ page: '/hospital-cover' })
    expect(body.result).toBe('{"status":"success"}')
  })

  it('logUserInput after a second initSession uses the new sessionId', () => {
    jest.spyOn(globalThis.crypto, 'randomUUID')
      .mockReturnValueOnce('session-one' as any)
      .mockReturnValueOnce('session-two' as any)

    const { result } = renderHook(() => useLangfuseTrace())
    act(() => { result.current.initSession() })
    act(() => { result.current.initSession() })
    act(() => { result.current.logUserInput('hello') })

    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body)
    expect(body.sessionId).toBe('session-two')
  })
})

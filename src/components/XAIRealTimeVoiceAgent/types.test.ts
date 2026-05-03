import type { AgentStatus, TranscriptMessage } from './types'

describe('types', () => {
  it('AgentStatus values compile', () => {
    const statuses: AgentStatus[] = ['idle', 'listening', 'thinking', 'speaking']
    expect(statuses).toHaveLength(4)
  })

  it('TranscriptMessage has required fields', () => {
    const msg: TranscriptMessage = { id: '1', role: 'user', text: 'Hello' }
    expect(msg.id).toBe('1')
    expect(msg.role).toBe('user')
    expect(msg.text).toBe('Hello')
  })

  it('TranscriptMessage supports optional pending flag', () => {
    const msg: TranscriptMessage = { id: '1', role: 'assistant', text: '', pending: true }
    expect(msg.pending).toBe(true)
  })
})

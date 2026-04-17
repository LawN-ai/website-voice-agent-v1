import { getSystemPrompt } from './getSystemPrompt'

describe('getSystemPrompt', () => {
  it('returns a non-empty string', () => {
    expect(typeof getSystemPrompt()).toBe('string')
    expect(getSystemPrompt().length).toBeGreaterThan(0)
  })

  it('mentions ABC Health Insurance', () => {
    expect(getSystemPrompt()).toContain('ABC Health Insurance')
  })
})

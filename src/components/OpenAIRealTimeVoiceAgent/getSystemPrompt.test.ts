import { getSystemPrompt } from './getSystemPrompt'

describe('getSystemPrompt', () => {
  it('returns a non-empty string', () => {
    expect(typeof getSystemPrompt()).toBe('string')
    expect(getSystemPrompt().length).toBeGreaterThan(0)
  })

  it('mentions Dupa Health Insurance', () => {
    expect(getSystemPrompt()).toContain('Dupa Health Insurance')
  })
})

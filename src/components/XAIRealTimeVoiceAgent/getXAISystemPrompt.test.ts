import { getXAISystemPrompt } from './getXAISystemPrompt'

describe('getXAISystemPrompt', () => {
  it('returns a non-empty string', () => {
    expect(typeof getXAISystemPrompt()).toBe('string')
    expect(getXAISystemPrompt().length).toBeGreaterThan(0)
  })

  it('mentions ABC Health Insurance', () => {
    expect(getXAISystemPrompt()).toContain('ABC Health Insurance')
  })

  it('includes conversation protocol instruction about brevity', () => {
    expect(getXAISystemPrompt()).toContain('BREVITY')
  })

  it('includes navigate_to_page tool reference', () => {
    expect(getXAISystemPrompt()).toContain('navigate_to_page')
  })
})

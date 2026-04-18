import { getSystemPrompt } from './getGeminiSystemPrompt'

describe('getSystemPrompt', () => {
  it('returns a non-empty string', () => {
    expect(typeof getSystemPrompt()).toBe('string')
    expect(getSystemPrompt().length).toBeGreaterThan(0)
  })

  it('includes the ABC Health Insurance role', () => {
    expect(getSystemPrompt()).toContain('ABC Health Insurance')
  })

  it('mentions all three tool names', () => {
    const prompt = getSystemPrompt()
    expect(prompt).toContain('navigate_to_page')
    expect(prompt).toContain('get_available_products')
    expect(prompt).toContain('scroll_to_product')
  })

  it('includes the hospital and extras product offerings constraint', () => {
    const prompt = getSystemPrompt()
    expect(prompt).toContain('Hospital only products')
    expect(prompt).toContain('Extras only products')
  })
})

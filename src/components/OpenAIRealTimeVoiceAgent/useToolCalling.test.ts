import { toolDefinitions, executeToolCall } from './useToolCalling'

describe('toolDefinitions', () => {
  it('contains exactly three tools', () => {
    expect(toolDefinitions).toHaveLength(3)
  })

  it('has navigate_to_page with required page parameter', () => {
    const tool = toolDefinitions.find(t => t.name === 'navigate_to_page')
    expect(tool).toBeDefined()
    expect(tool!.type).toBe('function')
    expect(tool!.parameters.required).toContain('page')
  })

  it('has get_available_products', () => {
    const tool = toolDefinitions.find(t => t.name === 'get_available_products')
    expect(tool).toBeDefined()
    expect(tool!.type).toBe('function')
    expect(tool!.parameters.properties).toEqual({})
  })

  it('has scroll_to_product with required product_name parameter', () => {
    const tool = toolDefinitions.find(t => t.name === 'scroll_to_product')
    expect(tool).toBeDefined()
    expect(tool!.type).toBe('function')
    expect(tool!.parameters.required).toContain('product_name')
  })
})

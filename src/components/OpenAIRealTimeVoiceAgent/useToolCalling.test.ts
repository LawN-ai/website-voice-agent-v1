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

describe('executeToolCall - navigate_to_page', () => {
  afterEach(() => jest.restoreAllMocks())

  it('dispatches app:navigate event with the correct path', async () => {
    const dispatchSpy = jest.spyOn(window, 'dispatchEvent')
    await executeToolCall('navigate_to_page', { page: '/hospital-cover' })
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'app:navigate' })
    )
  })

  it('returns success status', async () => {
    jest.spyOn(window, 'dispatchEvent')
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/hospital-cover' }))
    expect(result.status).toBe('success')
  })

  it('suggests get_available_products for /hospital-cover', async () => {
    jest.spyOn(window, 'dispatchEvent')
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/hospital-cover' }))
    expect(result.suggested_next_action).toBe('get_available_products')
  })

  it('suggests get_available_products for /extras-cover', async () => {
    jest.spyOn(window, 'dispatchEvent')
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/extras-cover' }))
    expect(result.suggested_next_action).toBe('get_available_products')
  })

  it('does not suggest get_available_products for other pages', async () => {
    jest.spyOn(window, 'dispatchEvent')
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/about' }))
    expect(result.suggested_next_action).toBeUndefined()
  })
})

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
      expect.objectContaining({
        type: 'app:navigate',
        detail: { path: '/hospital-cover' },
      })
    )
  })

  it('returns success status', async () => {
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/hospital-cover' }))
    expect(result.status).toBe('success')
  })

  it('suggests get_available_products for /hospital-cover', async () => {
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/hospital-cover' }))
    expect(result.suggested_next_action).toBe('get_available_products')
  })

  it('suggests get_available_products for /extras-cover', async () => {
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/extras-cover' }))
    expect(result.suggested_next_action).toBe('get_available_products')
  })

  it('does not suggest get_available_products for other pages', async () => {
    const result = JSON.parse(await executeToolCall('navigate_to_page', { page: '/about' }))
    expect(result.suggested_next_action).toBeUndefined()
  })
})

describe('executeToolCall - get_available_products', () => {
  afterEach(() => {
    jest.useRealTimers()
  })

  it('dispatches app:get-products and resolves with products on app:products-ready', async () => {
    const products = [{ product_name: 'Bronze Hospital', cover_type: 'hospital' }]

    // Simulate AppEventListener: respond to app:get-products with app:products-ready
    const handleGetProducts = () => {
      window.dispatchEvent(new CustomEvent('app:products-ready', { detail: { products } }))
    }
    window.addEventListener('app:get-products', handleGetProducts)

    const result = JSON.parse(await executeToolCall('get_available_products', {}))

    window.removeEventListener('app:get-products', handleGetProducts)

    expect(result.status).toBe('success')
    expect(result.products).toEqual(products)
  })

  it('returns error status on timeout when app:products-ready never fires', async () => {
    jest.useFakeTimers()
    // No handler registered — app:products-ready never fires

    const promise = executeToolCall('get_available_products', {})
    jest.advanceTimersByTime(6000)
    const result = JSON.parse(await promise)

    expect(result.status).toBe('error')
    expect(result.message).toContain('timeout')
  })

  it('returns error when app:products-ready fires without detail', async () => {
    const handleGetProducts = () => {
      window.dispatchEvent(new Event('app:products-ready'))
    }
    window.addEventListener('app:get-products', handleGetProducts)

    const result = JSON.parse(await executeToolCall('get_available_products', {}))

    window.removeEventListener('app:get-products', handleGetProducts)

    expect(result.status).toBe('error')
    expect(result.message).toContain('missing detail')
  })
})

describe('executeToolCall - scroll_to_product', () => {
  afterEach(() => {
    window.scrollToProduct = undefined
  })

  it('calls window.scrollToProduct with the product name and returns success', async () => {
    window.scrollToProduct = jest.fn()
    const result = JSON.parse(
      await executeToolCall('scroll_to_product', { product_name: 'Bronze Hospital' })
    )
    expect(window.scrollToProduct).toHaveBeenCalledWith('Bronze Hospital')
    expect(result.status).toBe('success')
  })

  it('returns error when window.scrollToProduct is not defined', async () => {
    const result = JSON.parse(
      await executeToolCall('scroll_to_product', { product_name: 'Bronze Hospital' })
    )
    expect(result.status).toBe('error')
    expect(result.message).toContain('Navigate to a product page first')
  })

  it('returns error when product_name is whitespace only', async () => {
    const result = JSON.parse(
      await executeToolCall('scroll_to_product', { product_name: '   ' })
    )
    expect(result.status).toBe('error')
    expect(result.message).toContain('Invalid or missing product_name')
  })

  it('returns error when product_name is not a string', async () => {
    const result = JSON.parse(
      await executeToolCall('scroll_to_product', { product_name: 42 })
    )
    expect(result.status).toBe('error')
    expect(result.message).toContain('Invalid or missing product_name')
  })
})

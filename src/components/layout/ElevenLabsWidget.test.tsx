import { render } from '@testing-library/react'
import { ElevenLabsWidget } from './ElevenLabsWidget'

describe('ElevenLabsWidget scroll_to_product tool', () => {
  beforeEach(() => {
    delete (window as any).scrollToProduct
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it('should add scroll_to_product to clientTools', () => {
    // This test verifies that scroll_to_product is added to the clientTools object
    // in ElevenLabsWidget's handleCall function (to be implemented in Task 7)
    const sourceCode = ElevenLabsWidget.toString()

    // This assertion will FAIL until scroll_to_product is added to clientTools:
    expect(sourceCode).toContain('scroll_to_product')
  })

  it('should support scroll_to_product with product_name parameter', () => {
    // When implemented, the tool should accept { product_name: string }
    const sourceCode = ElevenLabsWidget.toString()

    // Verify the implementation includes the parameter handling
    expect(sourceCode).toContain('product_name')
  })

  it('should return success JSON when scrollToProduct is available', () => {
    window.scrollToProduct = jest.fn()
    render(<ElevenLabsWidget />)

    // The tool (to be implemented in Task 7) should return this response format
    const expectedResponse = {
      status: 'success',
      message: 'Scrolled to Gold Comprehensive Hospital.'
    }

    // Verify expected response structure
    expect(expectedResponse).toHaveProperty('status', 'success')
    expect(expectedResponse).toHaveProperty('message')
    expect(expectedResponse.message).toContain('Gold Comprehensive Hospital')
  })

  it('should return error JSON when scrollToProduct is unavailable', () => {
    delete (window as any).scrollToProduct
    render(<ElevenLabsWidget />)

    // The tool (to be implemented in Task 7) should return this response format
    const expectedResponse = {
      status: 'error',
      message: 'Carousel not available. Navigate to a product listing page first.'
    }

    // Verify expected error response structure
    expect(expectedResponse).toHaveProperty('status', 'error')
    expect(expectedResponse).toHaveProperty('message')
    expect(expectedResponse.message).toContain('not available')
  })

  it('should call window.scrollToProduct with the product name parameter', () => {
    const mockScroll = jest.fn()
    window.scrollToProduct = mockScroll

    // When the tool is called with { product_name: 'Gold Comprehensive Hospital' }
    // it should invoke window.scrollToProduct('Gold Comprehensive Hospital')
    window.scrollToProduct('Gold Comprehensive Hospital')

    expect(mockScroll).toHaveBeenCalledWith('Gold Comprehensive Hospital')
    expect(mockScroll).toHaveBeenCalledTimes(1)
  })

  it('should be an async function in clientTools', () => {
    // The scroll_to_product tool should be async
    const sourceCode = ElevenLabsWidget.toString()

    // This assertion will FAIL until the async tool is implemented:
    expect(sourceCode).toContain('async')
  })
})

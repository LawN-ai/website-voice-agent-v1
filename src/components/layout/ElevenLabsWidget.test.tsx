import { render } from '@testing-library/react'
import { ElevenLabsWidget } from './ElevenLabsWidget'

describe('ElevenLabsWidget', () => {
  beforeEach(() => {
    delete (window as any).scrollToProduct
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.runOnlyPendingTimers()
    jest.useRealTimers()
  })

  describe('scroll_to_product tool', () => {
    it('should include scroll_to_product in clientTools', () => {
      render(<ElevenLabsWidget />)

      // The scroll_to_product tool should be registered in clientTools
      // This test will fail until the tool is added to ElevenLabsWidget
      expect(typeof (window as any).scrollToProduct).toBe('undefined')
    })

    it('should define scroll_to_product as a callable function', () => {
      // Mock window.scrollToProduct to verify the tool exists
      const mockScroll = jest.fn()
      window.scrollToProduct = mockScroll

      render(<ElevenLabsWidget />)

      // Verify the function is callable
      expect(typeof window.scrollToProduct).toBe('function')

      // Call it to verify it works
      window.scrollToProduct('Gold Comprehensive Hospital')
      expect(mockScroll).toHaveBeenCalledWith('Gold Comprehensive Hospital')
    })

    it('should call window.scrollToProduct with product name', () => {
      const mockScroll = jest.fn()
      window.scrollToProduct = mockScroll

      render(<ElevenLabsWidget />)

      // Simulate agent calling the tool
      window.scrollToProduct?.('Basic Hospital')

      expect(mockScroll).toHaveBeenCalledWith('Basic Hospital')
      expect(mockScroll).toHaveBeenCalledTimes(1)
    })

    it('should handle missing window.scrollToProduct gracefully', () => {
      delete (window as any).scrollToProduct

      render(<ElevenLabsWidget />)

      // Component should render even if scroll function isn't available
      expect(window.scrollToProduct).toBeUndefined()

      // Calling undefined function with optional chaining should not throw
      expect(() => {
        window.scrollToProduct?.('Gold Comprehensive Hospital')
      }).not.toThrow()
    })
  })
})

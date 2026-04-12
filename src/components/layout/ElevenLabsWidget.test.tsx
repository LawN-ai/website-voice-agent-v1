import { render } from '@testing-library/react'
import { ElevenLabsWidget } from './ElevenLabsWidget'

describe('ElevenLabsWidget', () => {
  // Tests will be added here
})

describe('scroll_to_product tool', () => {
  beforeEach(() => {
    // Clear the window function before each test
    delete (window as any).scrollToProduct
  })

  it('should include scroll_to_product in clientTools', (done) => {
    const mockElement = document.createElement('elevenlabs-convai')
    document.body.appendChild(mockElement)

    render(<ElevenLabsWidget />)

    // Wait a tick for the effect to run
    setTimeout(() => {
      // Simulate the elevenlabs-convai:call event
      const event = new CustomEvent('elevenlabs-convai:call', {
        detail: {
          config: {
            clientTools: {}
          }
        }
      })

      mockElement.dispatchEvent(event)

      // Check that clientTools has been populated with scroll_to_product
      expect(typeof event.detail.config.clientTools.scroll_to_product).toBe('function')

      document.body.removeChild(mockElement)
      done()
    }, 0)
  })

  it('should call window.scrollToProduct when tool is invoked', (done) => {
    // Mock the window.scrollToProduct function
    const mockScroll = jest.fn()
    window.scrollToProduct = mockScroll

    const mockElement = document.createElement('elevenlabs-convai')
    document.body.appendChild(mockElement)

    render(<ElevenLabsWidget />)

    setTimeout(() => {
      const event = new CustomEvent('elevenlabs-convai:call', {
        detail: {
          config: {
            clientTools: {}
          }
        }
      })

      mockElement.dispatchEvent(event)

      // Call the tool
      const scrollTool = event.detail.config.clientTools.scroll_to_product
      scrollTool({ product_name: 'Gold Comprehensive Hospital' })

      // Verify window.scrollToProduct was called
      expect(mockScroll).toHaveBeenCalledWith('Gold Comprehensive Hospital')

      document.body.removeChild(mockElement)
      done()
    }, 0)
  })

  it('should return success response when window.scrollToProduct exists', (done) => {
    window.scrollToProduct = jest.fn()

    const mockElement = document.createElement('elevenlabs-convai')
    document.body.appendChild(mockElement)

    render(<ElevenLabsWidget />)

    setTimeout(() => {
      const event = new CustomEvent('elevenlabs-convai:call', {
        detail: {
          config: {
            clientTools: {}
          }
        }
      })

      mockElement.dispatchEvent(event)

      const scrollTool = event.detail.config.clientTools.scroll_to_product
      const response = scrollTool({ product_name: 'Gold Comprehensive Hospital' })

      if (response instanceof Promise) {
        response.then((result: string) => {
          const parsed = JSON.parse(result)
          expect(parsed.status).toBe('success')
          expect(parsed.message).toContain('Gold Comprehensive Hospital')
          document.body.removeChild(mockElement)
          done()
        })
      } else {
        const parsed = JSON.parse(response)
        expect(parsed.status).toBe('success')
        expect(parsed.message).toContain('Gold Comprehensive Hospital')
        document.body.removeChild(mockElement)
        done()
      }
    }, 0)
  })

  it('should return error response when window.scrollToProduct is undefined', (done) => {
    // Make sure it's not defined
    delete (window as any).scrollToProduct

    const mockElement = document.createElement('elevenlabs-convai')
    document.body.appendChild(mockElement)

    render(<ElevenLabsWidget />)

    setTimeout(() => {
      const event = new CustomEvent('elevenlabs-convai:call', {
        detail: {
          config: {
            clientTools: {}
          }
        }
      })

      mockElement.dispatchEvent(event)

      const scrollTool = event.detail.config.clientTools.scroll_to_product
      const response = scrollTool({ product_name: 'Gold Comprehensive Hospital' })

      if (response instanceof Promise) {
        response.then((result: string) => {
          const parsed = JSON.parse(result)
          expect(parsed.status).toBe('error')
          expect(parsed.message).toContain('not available')
          document.body.removeChild(mockElement)
          done()
        })
      } else {
        const parsed = JSON.parse(response)
        expect(parsed.status).toBe('error')
        expect(parsed.message).toContain('not available')
        document.body.removeChild(mockElement)
        done()
      }
    }, 0)
  })
})

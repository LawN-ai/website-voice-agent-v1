import { render, screen, waitFor } from '@testing-library/react'
import { fireEvent } from '@testing-library/react'
import { ProductCarousel } from './ProductCarousel'
import { getProducts, toHospitalCoverProduct } from '@/lib/products'

const products = getProducts().map(toHospitalCoverProduct)

describe('ProductCarousel', () => {
  it('renders all 8 product cards', () => {
    render(
      <ProductCarousel
        products={products}
        ariaLabel="Hospital cover products"
        heading="Choose your hospital cover"
      />
    )
    expect(screen.getAllByRole('article')).toHaveLength(8)
  })

  it('has an accessible region label', () => {
    render(
      <ProductCarousel
        products={products}
        ariaLabel="Hospital cover products"
        heading="Choose your hospital cover"
      />
    )
    expect(
      screen.getByRole('region', { name: /hospital cover products/i })
    ).toBeInTheDocument()
  })

  it('renders previous and next buttons', () => {
    render(
      <ProductCarousel
        products={products}
        ariaLabel="Hospital cover products"
        heading="Choose your hospital cover"
      />
    )
    expect(screen.getByRole('button', { name: /previous product/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /next product/i })).toBeInTheDocument()
  })

  it('previous button is disabled at the start', () => {
    render(
      <ProductCarousel
        products={products}
        ariaLabel="Hospital cover products"
        heading="Choose your hospital cover"
      />
    )
    expect(screen.getByRole('button', { name: /previous product/i })).toBeDisabled()
  })

  it('renders the heading', () => {
    render(
      <ProductCarousel
        products={products}
        ariaLabel="Hospital cover products"
        heading="Choose your hospital cover"
      />
    )
    expect(screen.getByRole('heading', { name: /choose your hospital cover/i })).toBeInTheDocument()
  })
})

describe('scrollToProduct', () => {
  beforeEach(() => {
    delete (window as any).scrollToProduct
  })

  it('should scroll to a product by name', async () => {
    const products = [
      {
        product_name: 'Basic Hospital',
        cover_level: 'Basic',
        cover_level_label: 'Basic',
        cover_type: 'hospital' as const,
        price_per_week: '$10.00',
        excess: '$500',
        services: []
      },
      {
        product_name: 'Gold Comprehensive Hospital',
        cover_level: 'Gold',
        cover_level_label: 'Gold',
        cover_type: 'hospital' as const,
        price_per_week: '$72.58',
        excess: '$750',
        services: []
      }
    ]

    const { container } = render(
      <ProductCarousel
        products={products}
        ariaLabel="Test carousel"
        heading="Test Products"
      />
    )

    const scrollContainer = container.querySelector(
      '[aria-label="Scroll through products using arrow keys"]'
    ) as HTMLElement

    const initialScrollLeft = scrollContainer.scrollLeft

    // Call scrollToProduct function
    window.scrollToProduct?.('Gold Comprehensive Hospital')

    // Wait for smooth scroll to complete
    await waitFor(() => {
      expect(scrollContainer.scrollLeft).toBeGreaterThan(initialScrollLeft)
    })
  })

  it('should add highlight class to product card when scrolling to it', async () => {
    const products = [
      {
        product_name: 'Gold Comprehensive Hospital',
        cover_level: 'Gold',
        cover_level_label: 'Gold',
        cover_type: 'hospital' as const,
        price_per_week: '$72.58',
        excess: '$750',
        services: [
          { service: 'Accommodation', cover_level: 'included' as const }
        ]
      }
    ]

    const { container } = render(
      <ProductCarousel
        products={products}
        ariaLabel="Test carousel"
        heading="Test Products"
      />
    )

    const card = container.querySelector('[data-component="ProductCard"]') as HTMLElement

    // Call scrollToProduct to add highlight
    window.scrollToProduct?.('Gold Comprehensive Hospital')

    // Wait for highlight class to be added
    await waitFor(() => {
      expect(card.classList.contains('highlight')).toBe(true)
    })
  })

  it('should register scrollToProduct function to window on mount', () => {
    const products = [
      {
        product_name: 'Gold Comprehensive Hospital',
        cover_level: 'Gold',
        cover_level_label: 'Gold',
        cover_type: 'hospital' as const,
        price_per_week: '$72.58',
        excess: '$750',
        services: []
      }
    ]

    // Clear window function if it exists
    delete (window as any).scrollToProduct

    render(
      <ProductCarousel
        products={products}
        ariaLabel="Test carousel"
        heading="Test Products"
      />
    )

    // Verify the function is registered
    expect(typeof window.scrollToProduct).toBe('function')
  })

  it('should clean up window.scrollToProduct on unmount', () => {
    const products = [
      {
        product_name: 'Gold Comprehensive Hospital',
        cover_level: 'Gold',
        cover_level_label: 'Gold',
        cover_type: 'hospital' as const,
        price_per_week: '$72.58',
        excess: '$750',
        services: []
      }
    ]

    const { unmount } = render(
      <ProductCarousel
        products={products}
        ariaLabel="Test carousel"
        heading="Test Products"
      />
    )

    // Verify function is registered
    expect(typeof window.scrollToProduct).toBe('function')

    // Unmount the component
    unmount()

    // Verify the function is cleaned up
    expect(window.scrollToProduct).toBeUndefined()
  })
})

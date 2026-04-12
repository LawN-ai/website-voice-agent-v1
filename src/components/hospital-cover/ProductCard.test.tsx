import { render, screen } from '@testing-library/react'
import { ProductCard } from './ProductCard'
import { getProducts, getExtrasProducts, toHospitalCoverProduct, toExtrasCoverProduct, slugify } from '@/lib/products'

const goldProduct = toHospitalCoverProduct(
  getProducts().find(p => p.product_name === 'Gold Comprehensive Hospital')!
)
const basicProduct = toHospitalCoverProduct(
  getProducts().find(p => p.product_name === 'Basic Accident Only Hospital')!
)

describe('ProductCard', () => {
  it('renders the product name', () => {
    render(<ProductCard product={goldProduct} />)
    expect(screen.getByText('Gold Comprehensive Hospital')).toBeInTheDocument()
  })

  it('renders the price', () => {
    render(<ProductCard product={goldProduct} />)
    expect(screen.getByText(/\$72\.58/)).toBeInTheDocument()
  })

  it('renders all 30 services', () => {
    render(<ProductCard product={goldProduct} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(30)
  })

  it('Select button has accessible aria-label with product name', () => {
    render(<ProductCard product={goldProduct} />)
    expect(
      screen.getAllByRole('link', { name: /select gold comprehensive hospital/i })[0]
    ).toBeInTheDocument()
  })

  it('Select button links to correct slug URL', () => {
    render(<ProductCard product={goldProduct} />)
    const link = screen.getAllByRole('link', { name: /select gold comprehensive hospital/i })[0]
    expect(link).toHaveAttribute('href', `/hospital-cover/${slugify(goldProduct.product_name)}`)
  })

  it('shows Included badge for included services', () => {
    render(<ProductCard product={goldProduct} />)
    const includedBadges = screen.getAllByText('Included')
    expect(includedBadges.length).toBeGreaterThan(0)
  })

  it('shows Restricted and Excluded badges for basic product', () => {
    render(<ProductCard product={basicProduct} />)
    expect(screen.getAllByText('Restricted').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Excluded').length).toBeGreaterThan(0)
  })

  it('renders excess when present', () => {
    render(<ProductCard product={goldProduct} />)
    expect(screen.getByText(/excess/i)).toBeInTheDocument()
  })

  it('does not render excess line for extras product', () => {
    const extrasProduct = toExtrasCoverProduct(getExtrasProducts()[0])
    render(<ProductCard product={extrasProduct} />)
    expect(screen.queryByText(/excess/i)).not.toBeInTheDocument()
  })
})

describe('ProductCard highlight ribbon', () => {
  it('should render a hidden ribbon by default', () => {
    const { container } = render(<ProductCard product={goldProduct} />)

    // Look for the ribbon element
    const ribbon = container.querySelector('[data-component="ProductCardHighlightRibbon"]')

    // Ribbon should exist in DOM
    expect(ribbon).toBeInTheDocument()

    // Ribbon should have 'hidden' class by default
    expect(ribbon).toHaveClass('hidden')
  })

  it('should show ribbon when card has highlight class', () => {
    const { container } = render(<ProductCard product={goldProduct} />)

    // Get the article element (the card container)
    const card = container.querySelector('[data-component="ProductCard"]') as HTMLElement
    const ribbon = container.querySelector('[data-component="ProductCardHighlightRibbon"]') as HTMLElement

    // Ribbon should exist
    expect(ribbon).toBeInTheDocument()

    // Before highlight: ribbon should be hidden
    expect(ribbon).toHaveClass('hidden')
    expect(window.getComputedStyle(ribbon).display).toBe('none')

    // Simulate scrollToProduct behavior: add highlight class to card
    card.classList.add('highlight')

    // After adding highlight class:
    // 1. Verify the class was added to the card
    expect(card).toHaveClass('highlight')

    // 2. Verify the ribbon's display changes to 'block' via CSS selector [.highlight_&]:block
    // In real browsers with CSS processing, this assertion validates that the CSS works
    expect(window.getComputedStyle(ribbon).display).toBe('block')
  })
})

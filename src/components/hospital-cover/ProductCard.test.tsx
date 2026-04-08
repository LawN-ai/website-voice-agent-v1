import { render, screen } from '@testing-library/react'
import { ProductCard } from './ProductCard'
import { getProducts, slugify } from '@/lib/products'

const goldProduct = getProducts().find(p => p.product_name === 'Gold Comprehensive Hospital')!
const basicProduct = getProducts().find(p => p.product_name === 'Basic Accident Only Hospital')!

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
      screen.getByRole('button', { name: /select gold comprehensive hospital/i })
    ).toBeInTheDocument()
  })

  it('Select button links to correct slug URL', () => {
    render(<ProductCard product={goldProduct} />)
    const link = screen.getByRole('link', { name: /select gold comprehensive hospital/i })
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
})

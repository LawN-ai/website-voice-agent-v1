import { render, screen } from '@testing-library/react'
import { ServicesList } from './ServicesList'
import { getProducts } from '@/lib/products'

const goldProduct = getProducts().find(p => p.product_name === 'Gold Comprehensive Hospital')!
const basicProduct = getProducts().find(p => p.product_name === 'Basic Accident Only Hospital')!

describe('ServicesList', () => {
  it('renders all 30 services as list items', () => {
    render(<ServicesList product={goldProduct} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(30)
  })

  it('renders Included badges for gold product', () => {
    render(<ServicesList product={goldProduct} />)
    expect(screen.getAllByText('Included').length).toBe(30)
  })

  it('renders Restricted and Excluded badges for basic product', () => {
    render(<ServicesList product={basicProduct} />)
    expect(screen.getAllByText('Restricted').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Excluded').length).toBeGreaterThan(0)
  })

  it('renders Join Now button at the bottom', () => {
    render(<ServicesList product={goldProduct} />)
    expect(screen.getByRole('button', { name: /join now — gold comprehensive hospital/i })).toBeInTheDocument()
  })
})

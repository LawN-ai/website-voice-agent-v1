import { render, screen } from '@testing-library/react'
import { ServicesList } from './ServicesList'
import { getProducts, getExtrasProducts, toHospitalCoverProduct, toExtrasCoverProduct } from '@/lib/products'

const goldProduct = toHospitalCoverProduct(
  getProducts().find(p => p.product_name === 'Gold Comprehensive Hospital')!
)
const basicProduct = toHospitalCoverProduct(
  getProducts().find(p => p.product_name === 'Basic Accident Only Hospital')!
)
const extrasProduct = toExtrasCoverProduct(
  getExtrasProducts().find(p => p.product_name === 'Extras Saver')!
)

describe('ServicesList', () => {
  it('renders all 30 services for hospital product as list items', () => {
    render(<ServicesList product={goldProduct} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(30)
  })

  it('renders Included badges for gold product', () => {
    render(<ServicesList product={goldProduct} />)
    expect(screen.getAllByText('Included')).toHaveLength(30)
  })

  it('renders Restricted and Excluded badges for basic product', () => {
    render(<ServicesList product={basicProduct} />)
    expect(screen.getAllByText('Restricted').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Excluded').length).toBeGreaterThan(0)
  })

  it('renders Join Now button with correct aria-label for hospital product', () => {
    render(<ServicesList product={goldProduct} />)
    expect(screen.getByRole('button', { name: /join now — gold comprehensive hospital/i })).toBeInTheDocument()
  })

  it('renders 27 services for extras product', () => {
    render(<ServicesList product={extrasProduct} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(27)
  })

  it('renders Join Now button with correct aria-label for extras product', () => {
    render(<ServicesList product={extrasProduct} />)
    expect(screen.getByRole('button', { name: /join now — extras saver/i })).toBeInTheDocument()
  })
})

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProductCarousel } from './ProductCarousel'
import { getProducts, toHospitalCoverProduct } from '@/lib/products'

const products = getProducts().map(toHospitalCoverProduct)

describe('ProductCarousel', () => {
  it('renders all 8 product cards', () => {
    render(<ProductCarousel products={products} />)
    expect(screen.getAllByRole('article')).toHaveLength(8)
  })

  it('has an accessible region label', () => {
    render(<ProductCarousel products={products} />)
    expect(
      screen.getByRole('region', { name: /hospital cover products/i })
    ).toBeInTheDocument()
  })

  it('renders previous and next buttons', () => {
    render(<ProductCarousel products={products} />)
    expect(screen.getByRole('button', { name: /previous product/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /next product/i })).toBeInTheDocument()
  })

  it('previous button is disabled at the start', () => {
    render(<ProductCarousel products={products} />)
    expect(screen.getByRole('button', { name: /previous product/i })).toBeDisabled()
  })
})

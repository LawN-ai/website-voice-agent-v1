import { render, screen } from '@testing-library/react'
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

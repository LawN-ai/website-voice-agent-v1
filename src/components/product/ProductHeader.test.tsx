import { render, screen } from '@testing-library/react'
import { ProductHeader } from './ProductHeader'
import { getProducts } from '@/lib/products'

const product = getProducts().find(p => p.product_name === 'Gold Comprehensive Hospital')!

describe('ProductHeader', () => {
  it('renders the product name as a heading', () => {
    render(<ProductHeader product={product} />)
    expect(screen.getByRole('heading', { name: /gold comprehensive hospital/i })).toBeInTheDocument()
  })

  it('renders the price', () => {
    render(<ProductHeader product={product} />)
    expect(screen.getByText(/\$72\.58/)).toBeInTheDocument()
  })

  it('renders the tier label', () => {
    render(<ProductHeader product={product} />)
    expect(screen.getByText('Gold')).toBeInTheDocument()
  })

  it('renders Join Now button with accessible aria-label', () => {
    render(<ProductHeader product={product} />)
    expect(
      screen.getByRole('button', { name: /join now — gold comprehensive hospital/i })
    ).toBeInTheDocument()
  })

  it('Join Now button is not disabled', () => {
    render(<ProductHeader product={product} />)
    const btn = screen.getByRole('button', { name: /join now/i })
    expect(btn).not.toBeDisabled()
  })
})

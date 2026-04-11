import { render, screen } from '@testing-library/react'
import { ProductHeader } from './ProductHeader'
import { getProducts, getExtrasProducts, toHospitalCoverProduct, toExtrasCoverProduct } from '@/lib/products'

const product = toHospitalCoverProduct(
  getProducts().find(p => p.product_name === 'Gold Comprehensive Hospital')!
)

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

  it('renders category label as Hospital Cover', () => {
    render(<ProductHeader product={product} />)
    expect(screen.getByText(/hospital cover/i)).toBeInTheDocument()
  })

  it('renders excess when present', () => {
    render(<ProductHeader product={product} />)
    expect(screen.getByText(/excess per person/i)).toBeInTheDocument()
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

  it('does not render excess line for extras product', () => {
    const extrasProduct = toExtrasCoverProduct(getExtrasProducts()[0])
    render(<ProductHeader product={extrasProduct} />)
    expect(screen.queryByText(/excess per person/i)).not.toBeInTheDocument()
  })

  it('renders category label as Extras Cover for extras product', () => {
    const extrasProduct = toExtrasCoverProduct(getExtrasProducts()[0])
    render(<ProductHeader product={extrasProduct} />)
    expect(screen.getByText(/extras cover/i)).toBeInTheDocument()
  })
})

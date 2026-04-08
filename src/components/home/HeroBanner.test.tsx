import { render, screen } from '@testing-library/react'
import { HeroBanner } from './HeroBanner'

describe('HeroBanner', () => {
  it('renders the headline', () => {
    render(<HeroBanner />)
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })

  it('renders a Get a Quote button', () => {
    render(<HeroBanner />)
    expect(screen.getByRole('button', { name: /get a quote/i })).toBeInTheDocument()
  })

  it('Get a Quote button is focusable', () => {
    render(<HeroBanner />)
    const btn = screen.getByRole('button', { name: /get a quote/i })
    btn.focus()
    expect(btn).toHaveFocus()
  })
})

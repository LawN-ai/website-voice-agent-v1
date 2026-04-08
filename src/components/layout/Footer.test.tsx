import { render, screen } from '@testing-library/react'
import { Footer } from './Footer'

describe('Footer', () => {
  it('renders brand name and copyright', () => {
    render(<Footer />)
    expect(screen.getByText('Dupa Health Insurance')).toBeInTheDocument()
    expect(screen.getByText(/© 2026/)).toBeInTheDocument()
  })
})

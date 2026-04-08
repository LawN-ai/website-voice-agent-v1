import { render, screen } from '@testing-library/react'
import { CategoryCards } from './CategoryCards'

describe('CategoryCards', () => {
  it('renders 4 category cards', () => {
    render(<CategoryCards />)
    expect(screen.getAllByRole('article')).toHaveLength(4)
  })

  it('Hospital Cover card links to /hospital-cover', () => {
    render(<CategoryCards />)
    expect(screen.getByRole('link', { name: /hospital cover/i })).toHaveAttribute('href', '/hospital-cover')
  })

  it('renders all 4 card titles', () => {
    render(<CategoryCards />)
    expect(screen.getByText('Hospital Cover')).toBeInTheDocument()
    expect(screen.getByText('Extras Cover')).toBeInTheDocument()
    expect(screen.getByText('Combined Cover')).toBeInTheDocument()
    expect(screen.getByText('Why Dupa?')).toBeInTheDocument()
  })
})

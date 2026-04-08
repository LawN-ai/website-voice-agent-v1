import { getProducts, slugify, getProductBySlug } from './products'

describe('slugify', () => {
  it('converts product name to kebab-case', () => {
    expect(slugify('Gold Comprehensive Hospital')).toBe('gold-comprehensive-hospital')
  })

  it('handles names with special characters', () => {
    expect(slugify('Basic Accident Only Hospital')).toBe('basic-accident-only-hospital')
  })

  it('handles names with Plus', () => {
    expect(slugify('Bronze Plus Select Hospital')).toBe('bronze-plus-select-hospital')
  })
})

describe('getProducts', () => {
  it('returns an array of 8 products', () => {
    const products = getProducts()
    expect(products).toHaveLength(8)
  })

  it('each product has required fields', () => {
    const products = getProducts()
    products.forEach(p => {
      expect(p.product_name).toBeTruthy()
      expect(p.hospital_cover_level).toBeTruthy()
      expect(p.price_per_week).toBeTruthy()
      expect(p.excess).toBeTruthy()
      expect(p.hospital_services).toHaveLength(30)
    })
  })
})

describe('getProductBySlug', () => {
  it('finds the correct product by slug', () => {
    const product = getProductBySlug('gold-comprehensive-hospital')
    expect(product?.product_name).toBe('Gold Comprehensive Hospital')
  })

  it('returns undefined for unknown slug', () => {
    expect(getProductBySlug('not-a-product')).toBeUndefined()
  })
})

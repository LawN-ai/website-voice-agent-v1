import {
  getProducts,
  slugify,
  getProductBySlug,
  getExtrasProducts,
  getExtrasProductBySlug,
  toHospitalCoverProduct,
  toExtrasCoverProduct,
} from './products'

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

describe('getExtrasProducts', () => {
  it('returns an array of 11 products', () => {
    const products = getExtrasProducts()
    expect(products).toHaveLength(11)
  })

  it('each product has required fields', () => {
    const products = getExtrasProducts()
    products.forEach(p => {
      expect(p.product_name).toBeTruthy()
      expect(p.extras_cover_level).toBeTruthy()
      expect(p.price_per_week).toBeTruthy()
      expect(p.extras_services).toHaveLength(27)
    })
  })
})

describe('getExtrasProductBySlug', () => {
  it('finds the correct product by slug', () => {
    const product = getExtrasProductBySlug('top-extras')
    expect(product?.product_name).toBe('Top Extras')
  })

  it('returns undefined for unknown slug', () => {
    expect(getExtrasProductBySlug('not-a-product')).toBeUndefined()
  })
})

describe('toHospitalCoverProduct', () => {
  it('maps product name and price', () => {
    const raw = getProducts()[0]
    const result = toHospitalCoverProduct(raw)
    expect(result.product_name).toBe(raw.product_name)
    expect(result.price_per_week).toBe(raw.price_per_week)
  })

  it('maps cover_level_label from hospital_cover_level', () => {
    const raw = getProducts()[0]
    const result = toHospitalCoverProduct(raw)
    expect(result.cover_level_label).toBe(raw.hospital_cover_level)
  })

  it('maps excess', () => {
    const raw = getProducts()[0]
    const result = toHospitalCoverProduct(raw)
    expect(result.excess).toBe(raw.excess)
  })

  it('maps services from hospital_services', () => {
    const raw = getProducts()[0]
    const result = toHospitalCoverProduct(raw)
    expect(result.services).toBe(raw.hospital_services)
  })

  it('sets cover_type to hospital', () => {
    const result = toHospitalCoverProduct(getProducts()[0])
    expect(result.cover_type).toBe('hospital')
  })
})

describe('toExtrasCoverProduct', () => {
  it('maps product name and price', () => {
    const raw = getExtrasProducts()[0]
    const result = toExtrasCoverProduct(raw)
    expect(result.product_name).toBe(raw.product_name)
    expect(result.price_per_week).toBe(raw.price_per_week)
  })

  it('maps cover_level_label from extras_cover_level', () => {
    const raw = getExtrasProducts()[0]
    const result = toExtrasCoverProduct(raw)
    expect(result.cover_level_label).toBe(raw.extras_cover_level)
  })

  it('excess is undefined', () => {
    const result = toExtrasCoverProduct(getExtrasProducts()[0])
    expect(result.excess).toBeUndefined()
  })

  it('maps services from extras_services', () => {
    const raw = getExtrasProducts()[0]
    const result = toExtrasCoverProduct(raw)
    expect(result.services).toBe(raw.extras_services)
  })

  it('sets cover_type to extras', () => {
    const result = toExtrasCoverProduct(getExtrasProducts()[0])
    expect(result.cover_type).toBe('extras')
  })
})

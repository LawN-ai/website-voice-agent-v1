import productsData from '@/data/bupa_hospital_cover_products.json'
import extrasData from '@/data/bupa_extras_cover_products.json'

export interface HospitalService {
  service: string
  cover_level: 'included' | 'restricted' | 'excluded'
}

export interface Product {
  product_name: string
  hospital_cover_level: string
  price_per_week: string
  excess: string
  hospital_services: HospitalService[]
}

export interface ExtrasService {
  service: string
  cover_level: 'included' | 'excluded'
}

export interface ExtrasProduct {
  product_name: string
  extras_cover_level: string
  price_per_week: string
  extras_services: ExtrasService[]
}

export interface CoverService {
  service: string
  cover_level: 'included' | 'restricted' | 'excluded'
}

export interface CoverProduct {
  product_name: string
  cover_level_label: string
  price_per_week: string
  excess?: string
  services: CoverService[]
  cover_type: 'hospital' | 'extras'
}

export function getProducts(): Product[] {
  return productsData as Product[]
}

export function getExtrasProducts(): ExtrasProduct[] {
  return extrasData as ExtrasProduct[]
}

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function getProductBySlug(slug: string): Product | undefined {
  return getProducts().find(p => slugify(p.product_name) === slug)
}

export function getExtrasProductBySlug(slug: string): ExtrasProduct | undefined {
  return getExtrasProducts().find(p => slugify(p.product_name) === slug)
}

export function toHospitalCoverProduct(p: Product): CoverProduct {
  return {
    product_name: p.product_name,
    cover_level_label: p.hospital_cover_level,
    price_per_week: p.price_per_week,
    excess: p.excess,
    services: p.hospital_services,
    cover_type: 'hospital',
  }
}

export function toExtrasCoverProduct(p: ExtrasProduct): CoverProduct {
  return {
    product_name: p.product_name,
    cover_level_label: p.extras_cover_level,
    price_per_week: p.price_per_week,
    services: p.extras_services,
    cover_type: 'extras',
  }
}

export interface ProductForAgent {
  product_name: string
  cover_type: 'hospital' | 'extras'
  cover_level: string
  price_per_week: string
  excess?: string
  path: string
  services: Array<{
    service: string
    cover_level: 'included' | 'restricted' | 'excluded'
  }>
}

export function getProductsForAgent(): ProductForAgent[] {
  const hospitalProducts = getProducts().map(p => {
    const slug = slugify(p.product_name)
    return {
      product_name: p.product_name,
      cover_type: 'hospital' as const,
      cover_level: p.hospital_cover_level,
      price_per_week: p.price_per_week,
      excess: p.excess,
      path: `/hospital-cover/${slug}`,
      services: p.hospital_services,
    }
  })

  const extrasProducts = getExtrasProducts().map(p => {
    const slug = slugify(p.product_name)
    return {
      product_name: p.product_name,
      cover_type: 'extras' as const,
      cover_level: p.extras_cover_level,
      price_per_week: p.price_per_week,
      path: `/extras-cover/${slug}`,
      services: p.extras_services,
    }
  })

  return [...hospitalProducts, ...extrasProducts]
}

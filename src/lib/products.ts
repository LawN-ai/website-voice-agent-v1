import productsData from '@/data/bupa_hospital_cover_products.json'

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

export function getProducts(): Product[] {
  return productsData as Product[]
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

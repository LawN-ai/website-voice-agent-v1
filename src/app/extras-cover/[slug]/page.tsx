import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getExtrasProductBySlug, toExtrasCoverProduct } from '@/lib/products'
import { ProductHeader } from '@/components/product/ProductHeader'
import { ServicesList } from '@/components/product/ServicesList'

interface ProductPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params
  const product = getExtrasProductBySlug(slug)
  if (!product) return { title: 'Product not found | Dupa Health Insurance' }
  return {
    title: `${product.product_name} | Dupa Health Insurance`,
    description: `${product.extras_cover_level} extras cover from ${product.price_per_week} per week.`,
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params
  const product = getExtrasProductBySlug(slug)

  if (!product) {
    notFound()
  }

  const coverProduct = toExtrasCoverProduct(product)

  return (
    <div data-component="ProductPage">
      <ProductHeader product={coverProduct} />
      <ServicesList product={coverProduct} />
    </div>
  )
}

import { Metadata } from 'next'
import { getExtrasProducts, toExtrasCoverProduct } from '@/lib/products'
import { ProductCarousel } from '@/components/hospital-cover/ProductCarousel'

export const metadata: Metadata = {
  title: 'Extras Cover | Dupa Health Insurance',
  description: 'Discover our extras cover plans with dental, optical, physiotherapy and more — find the perfect level of cover for you.',
}

export default function ExtrasCoverPage() {
  const products = getExtrasProducts().map(toExtrasCoverProduct)

  return (
    <div data-component="ExtrasCoverPage">
      {/* Page hero */}
      <div className="bg-[#0057B8] text-white py-12">
        <div className="max-w-6xl mx-auto px-4">
          <h1 className="text-3xl md:text-4xl font-bold mb-3">Extras Cover</h1>
          <p className="text-blue-200 text-lg max-w-xl">
            From dental and optical to physiotherapy — choose extras cover that fits your needs.
          </p>
        </div>
      </div>

      <ProductCarousel
        products={products}
        ariaLabel="Extras cover products"
        heading="Choose your extras cover"
      />
    </div>
  )
}

import { Metadata } from 'next'
import { getProducts, toHospitalCoverProduct } from '@/lib/products'
import { ProductCarousel } from '@/components/hospital-cover/ProductCarousel'

export const metadata: Metadata = {
  title: 'Hospital Cover | Dupa Health Insurance',
  description: 'Choose from our range of hospital cover plans — from Basic to Gold.',
}

export default function HospitalCoverPage() {
  const products = getProducts().map(toHospitalCoverProduct)

  return (
    <div data-component="HospitalCoverPage">
      {/* Page hero */}
      <div className="bg-[#0057B8] text-white py-12">
        <div className="max-w-6xl mx-auto px-4">
          <h1 className="text-3xl md:text-4xl font-bold mb-3">Hospital Cover</h1>
          <p className="text-blue-200 text-lg max-w-xl">
            From basic accident cover to comprehensive gold — find the right level of protection for you.
          </p>
        </div>
      </div>

      <ProductCarousel
        products={products}
        ariaLabel="Hospital cover products"
        heading="Choose your hospital cover"
      />
    </div>
  )
}

import { Metadata } from 'next'
import { getProducts, toHospitalCoverProduct } from '@/lib/products'
import { ProductCarousel } from '@/components/hospital-cover/ProductCarousel'
import { QuoteWidget } from '@/components/QuoteWidget'
import quoteFormConfig from '@/data/quoteFormConfig.json'
import quoteRoutingConfig from '@/data/quoteRoutingConfig.json'
import type { QuoteFormConfig, QuoteRoutingConfig } from '@/components/QuoteWidget/types'

export const metadata: Metadata = {
  title: 'Hospital Cover | ABC Health Insurance',
  description: 'Choose from our range of hospital cover plans — from Basic to Gold.',
}

export default function HospitalCoverPage() {
  const products = getProducts().map(toHospitalCoverProduct)

  return (
    <div data-component="HospitalCoverPage">
      <div className="bg-[#FAFAF7] border-b border-[#E8E8E0] py-24">
        <div className="max-w-[1180px] mx-auto px-7">
          <div className="font-mono text-[12px] uppercase tracking-[0.12em] text-[#8F8F87] mb-5 flex gap-2.5">
            <span>Home</span>
            <span>/</span>
            <span>Hospital Cover</span>
          </div>
          <h1
            className="font-display font-semibold text-[#0A0A0A] leading-[1.02] tracking-[-0.035em] mb-5"
            style={{ fontSize: 'clamp(44px, 5.2vw, 84px)' }}
          >
            Hospital Cover
          </h1>
          <p className="text-[#5A5A55] text-[19px] leading-[1.5] max-w-[60ch] mb-8">
            From basic accident cover to comprehensive gold — find the right level of protection for you.
          </p>
          <QuoteWidget
            config={quoteFormConfig as QuoteFormConfig}
            routingConfig={quoteRoutingConfig as QuoteRoutingConfig}
          />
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

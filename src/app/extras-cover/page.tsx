import { Metadata } from 'next'
import { getExtrasProducts, toExtrasCoverProduct } from '@/lib/products'
import { ProductCarousel } from '@/components/hospital-cover/ProductCarousel'
import { QuoteWidget } from '@/components/QuoteWidget'
import quoteFormConfig from '@/data/quoteFormConfig.json'
import quoteRoutingConfig from '@/data/quoteRoutingConfig.json'
import type { QuoteFormConfig, QuoteRoutingConfig } from '@/components/QuoteWidget/types'

export const metadata: Metadata = {
  title: 'Extras Cover | ABC Health Insurance',
  description: 'Discover our extras cover plans with dental, optical, physiotherapy and more — find the perfect level of cover for you.',
}

export default function ExtrasCoverPage() {
  const products = getExtrasProducts().map(toExtrasCoverProduct)

  return (
    <div data-component="ExtrasCoverPage">
      <div className="bg-[#FAFAF7] border-b border-[#E8E8E0] py-24">
        <div className="max-w-[1180px] mx-auto px-7">
          <div className="font-mono text-[12px] uppercase tracking-[0.12em] text-[#8F8F87] mb-5 flex gap-2.5">
            <span>Home</span>
            <span>/</span>
            <span>Extras Cover</span>
          </div>
          <h1
            className="font-display font-semibold text-[#0A0A0A] leading-[1.02] tracking-[-0.035em] mb-5"
            style={{ fontSize: 'clamp(44px, 5.2vw, 84px)' }}
          >
            Extras Cover
          </h1>
          <p className="text-[#5A5A55] text-[19px] leading-[1.5] max-w-[60ch] mb-8">
            From dental and optical to physiotherapy — choose extras cover that fits your needs.
          </p>
          <QuoteWidget
            config={quoteFormConfig as QuoteFormConfig}
            routingConfig={quoteRoutingConfig as QuoteRoutingConfig}
          />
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

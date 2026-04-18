import Link from 'next/link'
import { CoverProduct } from '@/lib/products'
import { Button } from '@/components/ui/button'

interface ProductHeaderProps {
  product: CoverProduct
}

function getCategoryLabel(coverType: CoverProduct['cover_type']): string {
  return coverType === 'hospital' ? 'Hospital Cover' : 'Extras Cover'
}

function getCategoryHref(coverType: CoverProduct['cover_type']): string {
  return coverType === 'hospital' ? '/hospital-cover' : '/extras-cover'
}

export function ProductHeader({ product }: ProductHeaderProps) {
  const categoryLabel = getCategoryLabel(product.cover_type)
  const categoryHref = getCategoryHref(product.cover_type)

  return (
    <div
      data-component="ProductHeader"
      className="bg-[#FAFAF7] border-b border-[#E8E8E0] py-[72px]"
    >
      <div className="max-w-[1180px] mx-auto px-7">
        <div
          data-component="ProductHeaderCategory"
          className="font-mono text-[12px] uppercase tracking-[0.12em] text-[#8F8F87] mb-5 flex gap-2.5 items-center"
        >
          <Link href="/" className="hover:text-[#0A0A0A] transition-colors">Home</Link>
          <span className="text-[#E8E8E0]">/</span>
          <Link href={categoryHref} className="hover:text-[#0A0A0A] transition-colors">{categoryLabel}</Link>
          <span className="text-[#E8E8E0]">/</span>
          <span>{product.cover_level_label}</span>
        </div>

        <h1
          data-component="ProductHeaderTitle"
          className="font-display font-semibold text-[#0A0A0A] leading-[1.02] tracking-[-0.035em] mb-9"
          style={{ fontSize: 'clamp(48px, 6vw, 96px)' }}
        >
          {product.product_name}
        </h1>

        <div
          data-component="ProductHeaderPricing"
          className="flex flex-col md:flex-row md:items-end gap-12 flex-wrap"
        >
          <div>
            <div
              className="font-display font-semibold text-[56px] tracking-[-0.03em] leading-none flex items-baseline gap-1.5"
            >
              {product.price_per_week}
              <small className="text-base text-[#5A5A55] font-medium tracking-normal">/week</small>
            </div>
            {product.excess && (
              <p className="text-sm text-[#5A5A55] mt-1">{product.excess} excess per person</p>
            )}
          </div>

          <div data-component="ProductHeaderButton">
            <Button
              className="bg-[#0A0A0A] hover:opacity-90 text-[#FAFAF7] font-medium px-[18px] py-2.5 text-sm rounded-[10px] min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2"
              aria-label={`Join Now — ${product.product_name}`}
            >
              Join Now
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

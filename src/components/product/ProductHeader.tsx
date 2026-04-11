import { CoverProduct } from '@/lib/products'
import { Button } from '@/components/ui/button'

interface ProductHeaderProps {
  product: CoverProduct
}

function getCategoryLabel(coverType: CoverProduct['cover_type']): string {
  return coverType === 'hospital' ? 'Hospital Cover' : 'Extras Cover'
}

export function ProductHeader({ product }: ProductHeaderProps) {
  const categoryLabel = getCategoryLabel(product.cover_type)

  return (
    <div
      data-component="ProductHeader"
      className="bg-[#EAF4FB] border-b-4 border-[#0057B8] py-8"
    >
      <div className="max-w-3xl mx-auto px-4">
        <span data-component="ProductHeaderCategory" className="text-xs font-bold text-[#0057B8] uppercase tracking-widest">
          <span>{product.cover_level_label}</span>
          {` · ${categoryLabel}`}
        </span>
        <h1 data-component="ProductHeaderTitle" className="text-2xl md:text-3xl font-bold text-gray-900 mt-1 mb-4">
          {product.product_name}
        </h1>
        <div className="flex flex-col md:flex-row md:items-center gap-4 md:gap-8">
          <div data-component="ProductHeaderPricing">
            <span className="text-3xl font-extrabold text-[#0057B8]">
              {product.price_per_week}
            </span>
            <span className="text-gray-500 text-sm ml-1">/week</span>
            {product.excess && (
              <p className="text-gray-500 text-sm mt-0.5">{product.excess} excess per person</p>
            )}
          </div>
          <div data-component="ProductHeaderButton">
            <Button
              className="bg-[#0057B8] hover:bg-[#004a9e] text-white font-semibold px-8 py-3 text-base min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#0057B8] focus-visible:ring-offset-2"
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

import Link from 'next/link'
import { CoverProduct, CoverService, slugify } from '@/lib/products'

interface BadgeConfig {
  style: string
  label: string
}

const BADGE_CONFIG: Record<CoverService['cover_level'], BadgeConfig> = {
  included: { style: 'bg-[#1a7f4b] text-white', label: 'Included' },
  restricted: { style: 'bg-[#e07b00] text-white', label: 'Restricted' },
  excluded: { style: 'bg-[#c0392b] text-white', label: 'Excluded' },
}

interface ServiceBadgeProps {
  level: CoverService['cover_level']
}

function ServiceBadge({ level }: ServiceBadgeProps) {
  return (
    <span
      className={`text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap w-[80px] text-center flex-shrink-0 ${BADGE_CONFIG[level].style}`}
    >
      {BADGE_CONFIG[level].label}
    </span>
  )
}

interface ServiceRowProps {
  service: CoverService
}

function ServiceRow({ service }: ServiceRowProps) {
  return (
    <li className="flex items-center justify-between py-1.5 border-b border-gray-100 last:border-0 gap-2">
      <span className="text-sm text-gray-700">{service.service}</span>
      <ServiceBadge level={service.cover_level} />
    </li>
  )
}

interface ProductCardProps {
  product: CoverProduct
}

export function ProductCard({ product }: ProductCardProps) {
  const slug = slugify(product.product_name)
  const selectLabel = `Select ${product.product_name}`
  const servicesLabel = product.cover_type === 'hospital' ? 'Hospital Services' : 'Extras Services'

  return (
    <div className="relative">
      <article
        data-component="ProductCard"
        className="flex flex-col w-72 border border-gray-200 rounded-xl overflow-hidden shadow-sm bg-white flex-shrink-0"
      >
        {/* Header */}
        <div data-component="ProductCardHeader" className="bg-gradient-to-br from-[#0057B8] to-[#00A9E0] text-white p-4">
          <span className="text-xs font-semibold uppercase tracking-widest opacity-75 bg-white/20 px-2 py-0.5 rounded-full">
            {product.cover_level_label}
          </span>
          <h3 className="font-bold text-base mt-2 mb-3 leading-snug">{product.product_name}</h3>
          <div className="text-2xl font-extrabold">
            {product.price_per_week}
            <span className="text-sm font-normal opacity-80"> /week</span>
          </div>
          {product.excess && (
            <div className="text-xs opacity-70 mt-0.5">{product.excess} excess</div>
          )}
        </div>

        {/* Select Button Top */}
        <div data-component="ProductCardSelectButtonTop" className="px-3 pt-3 pb-2">
          <Link
            href={`/${product.cover_type}-cover/${slug}`}
            aria-label={selectLabel}
            className="block w-full text-center bg-[#0057B8] hover:bg-[#004a9e] text-white font-semibold py-2.5 rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-[#0057B8] focus-visible:ring-offset-2 outline-none min-h-[44px] flex items-center justify-center"
          >
            Select
          </Link>
        </div>

        {/* Services */}
        <div data-component="ProductCardServices" className="flex-1 px-3 py-2">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
            {servicesLabel}
          </p>
          <ul>
            {product.services.map(service => (
              <ServiceRow key={service.service} service={service} />
            ))}
          </ul>
        </div>

        {/* Select CTA */}
        <div data-component="ProductCardSelectButtonBottom" className="p-3 pt-0">
          <Link
            href={`/${product.cover_type}-cover/${slug}`}
            aria-label={selectLabel}
            className="block w-full text-center bg-[#0057B8] hover:bg-[#004a9e] text-white font-semibold py-2.5 rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-[#0057B8] focus-visible:ring-offset-2 outline-none min-h-[44px] flex items-center justify-center"
          >
            Select
          </Link>
        </div>
      </article>

      {/* Highlight Ribbon - shown when parent article has 'highlight' class via CSS rule in globals.css */}
      <div
        data-component="ProductCardHighlightRibbon"
        className="absolute -top-1 -right-1"
      >
        <div className="bg-[#FF9800] text-white text-xs font-bold px-3 py-1 rounded-bl-lg shadow-md">
          Now showing
        </div>
      </div>
    </div>
  )
}

import Link from 'next/link'
import { CoverProduct, CoverService, slugify } from '@/lib/products'

interface BadgeConfig {
  bg: string
  color: string
  label: string
}

const BADGE_CONFIG: Record<CoverService['cover_level'], BadgeConfig> = {
  included: {
    bg: 'oklch(0.94 0.05 155)',
    color: 'oklch(0.38 0.09 155)',
    label: 'Included',
  },
  restricted: {
    bg: 'oklch(0.95 0.05 75)',
    color: 'oklch(0.45 0.10 70)',
    label: 'Restricted',
  },
  excluded: {
    bg: '#F3F3EE',
    color: '#8F8F87',
    label: 'Excluded',
  },
}

interface ServiceBadgeProps {
  level: CoverService['cover_level']
}

function ServiceBadge({ level }: ServiceBadgeProps) {
  const cfg = BADGE_CONFIG[level]
  return (
    <span
      className="inline-flex items-center justify-center text-xs font-medium w-[76px] py-1 rounded-full whitespace-nowrap flex-shrink-0"
      style={{ background: cfg.bg, color: cfg.color }}
    >
      {cfg.label}
    </span>
  )
}

interface ServiceRowProps {
  service: CoverService
}

function ServiceRow({ service }: ServiceRowProps) {
  return (
    <li className="grid grid-cols-[1fr_auto] gap-3 items-center py-2.5 border-t border-[#E8E8E0] text-[13px]">
      <span className="text-[#0A0A0A]">{service.service}</span>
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
        className="flex flex-col w-[84vw] md:w-[300px] h-full border border-[#E8E8E0] rounded-[14px] overflow-hidden bg-white flex-shrink-0 hover:border-[#0A0A0A] hover:-translate-y-0.5 transition-all duration-200"
      >
        {/* Header */}
        <div data-component="ProductCardHeader" className="px-6 pt-7 pb-6 border-b border-[#E8E8E0] flex flex-col gap-1">
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8F8F87] mb-2">
            {product.cover_level_label}
          </span>
          <h3 className="font-display font-semibold text-[20px] tracking-[-0.02em] text-[#0A0A0A] m-0 mb-4">
            {product.product_name}
          </h3>
          <div className="font-display font-semibold text-[42px] tracking-[-0.03em] leading-none flex items-baseline gap-1">
            {product.price_per_week}
            <small className="text-[13px] text-[#5A5A55] font-medium tracking-normal">/week</small>
          </div>
          {product.excess && (
            <div className="text-[13px] text-[#5A5A55] mt-1">{product.excess} excess</div>
          )}
        </div>

        {/* Select Button Top */}
        <div data-component="ProductCardSelectButtonTop" className="px-6 pt-5 pb-0">
          <Link
            href={`/${product.cover_type}-cover/${slug}`}
            aria-label={selectLabel}
            className="block w-full text-center bg-[#0A0A0A] hover:opacity-90 text-[#FAFAF7] font-medium text-[13px] py-3 rounded-[10px] transition-opacity focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 outline-none min-h-[44px] flex items-center justify-center"
          >
            Select
          </Link>
        </div>

        {/* Services */}
        <div data-component="ProductCardServices" className="flex-1 px-6 pt-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#5A5A55] mb-2">
            {servicesLabel}
          </p>
          <ul>
            {product.services.map(service => (
              <ServiceRow key={service.service} service={service} />
            ))}
          </ul>
        </div>

        {/* Select CTA Bottom */}
        <div data-component="ProductCardSelectButtonBottom" className="px-6 py-6 border-t border-[#E8E8E0] mt-5">
          <Link
            href={`/${product.cover_type}-cover/${slug}`}
            aria-label={selectLabel}
            className="block w-full text-center bg-[#0A0A0A] hover:opacity-90 text-[#FAFAF7] font-medium text-[13px] py-3 rounded-[10px] transition-opacity focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 outline-none min-h-[44px] flex items-center justify-center"
          >
            Select {product.cover_level_label}
          </Link>
        </div>
      </article>

      {/* Highlight Ribbon */}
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

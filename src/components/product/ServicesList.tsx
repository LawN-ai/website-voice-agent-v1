import { CoverProduct, CoverService } from '@/lib/products'
import { Button } from '@/components/ui/button'

interface ServicesListProps {
  product: CoverProduct
}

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

interface ServiceRowProps {
  service: CoverService
}

function ServiceRow({ service }: ServiceRowProps) {
  const cfg = BADGE_CONFIG[service.cover_level]
  return (
    <li className="grid grid-cols-[1fr_auto] items-center py-4 border-b border-[#E8E8E0] last:border-0 gap-4">
      <span className="text-[15px] text-[#0A0A0A]">{service.service}</span>
      <span
        className="inline-flex items-center text-xs font-medium px-2.5 py-1 rounded-full whitespace-nowrap flex-shrink-0"
        style={{ background: cfg.bg, color: cfg.color }}
      >
        {cfg.label}
      </span>
    </li>
  )
}

export function ServicesList({ product }: ServicesListProps) {
  return (
    <div data-component="ServicesList" className="bg-[#FAFAF7] py-[72px] pb-24">
      <div className="max-w-[1180px] mx-auto px-7">
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-16">
          {/* Sidebar */}
          <div className="flex flex-col gap-0">
            <h3 className="font-mono text-[12px] uppercase tracking-[0.12em] text-[#5A5A55] font-medium m-0 mb-4">
              Plan Summary
            </h3>
            <div className="flex justify-between items-center py-4 border-t border-[#E8E8E0] text-[14px]">
              <span className="text-[#5A5A55]">Cover level</span>
              <span className="font-mono font-medium">{product.cover_level_label}</span>
            </div>
            <div className="flex justify-between items-center py-4 border-t border-[#E8E8E0] text-[14px]">
              <span className="text-[#5A5A55]">Premium</span>
              <span className="font-mono font-medium">{product.price_per_week}/wk</span>
            </div>
            {product.excess && (
              <div className="flex justify-between items-center py-4 border-t border-[#E8E8E0] text-[14px]">
                <span className="text-[#5A5A55]">Excess</span>
                <span className="font-mono font-medium">{product.excess}</span>
              </div>
            )}
          </div>

          {/* Services list */}
          <div>
            <h2
              data-component="ServicesListHeading"
              className="font-display font-semibold text-[28px] tracking-[-0.025em] text-[#0A0A0A] mb-6"
            >
              What&apos;s covered
            </h2>
            <ul data-component="ServicesListItems" className="border-t border-[#E8E8E0] mb-8">
              {product.services.map(service => (
                <ServiceRow key={service.service} service={service} />
              ))}
            </ul>
            <div data-component="ServicesListButton">
              <Button
                className="w-full bg-[#0A0A0A] hover:opacity-90 text-[#FAFAF7] font-medium py-3 text-sm rounded-[10px] min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2"
                aria-label={`Join Now — ${product.product_name}`}
              >
                Join Now
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

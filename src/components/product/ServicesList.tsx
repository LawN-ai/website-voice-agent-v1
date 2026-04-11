import { CoverProduct, CoverService } from '@/lib/products'
import { Button } from '@/components/ui/button'

interface ServicesListProps {
  product: CoverProduct
}

const BADGE_STYLES: Record<CoverService['cover_level'], string> = {
  included: 'bg-[#1a7f4b] text-white',
  restricted: 'bg-[#e07b00] text-white',
  excluded: 'bg-[#c0392b] text-white',
}

const BADGE_LABELS: Record<CoverService['cover_level'], string> = {
  included: 'Included',
  restricted: 'Restricted',
  excluded: 'Excluded',
}

interface ServiceRowProps {
  service: CoverService
}

function ServiceRow({ service }: ServiceRowProps) {
  return (
    <li className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0 gap-4">
      <span className="text-gray-700">{service.service}</span>
      <span
        className={`text-xs font-semibold px-3 py-1 rounded-full whitespace-nowrap w-[80px] text-center flex-shrink-0 ${BADGE_STYLES[service.cover_level]}`}
      >
        {BADGE_LABELS[service.cover_level]}
      </span>
    </li>
  )
}

export function ServicesList({ product }: ServicesListProps) {
  return (
    <div data-component="ServicesList" className="max-w-3xl mx-auto px-4 py-8">
      <h2 data-component="ServicesListHeading" className="text-xl font-bold text-gray-900 mb-4">What&apos;s covered</h2>
      <ul data-component="ServicesListItems" className="bg-white border border-gray-200 rounded-xl px-4 mb-8">
        {product.services.map(service => (
          <ServiceRow key={service.service} service={service} />
        ))}
      </ul>
      <div data-component="ServicesListButton">
        <Button
          className="w-full bg-[#0057B8] hover:bg-[#004a9e] text-white font-semibold py-3 text-base min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#0057B8] focus-visible:ring-offset-2"
          aria-label={`Join Now — ${product.product_name}`}
        >
          Join Now
        </Button>
      </div>
    </div>
  )
}

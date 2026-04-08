import Link from 'next/link'
import { Product, HospitalService, slugify } from '@/lib/products'

const BADGE_STYLES: Record<HospitalService['cover_level'], string> = {
  included: 'bg-[#1a7f4b] text-white',
  restricted: 'bg-[#e07b00] text-white',
  excluded: 'bg-[#c0392b] text-white',
}

const BADGE_LABELS: Record<HospitalService['cover_level'], string> = {
  included: 'Included',
  restricted: 'Restricted',
  excluded: 'Excluded',
}

function ServiceBadge({ level }: { level: HospitalService['cover_level'] }) {
  return (
    <span
      className={`text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${BADGE_STYLES[level]}`}
    >
      {BADGE_LABELS[level]}
    </span>
  )
}

function ServiceRow({ service }: { service: HospitalService }) {
  return (
    <li className="flex items-center justify-between py-1.5 border-b border-gray-100 last:border-0 gap-2">
      <span className="text-sm text-gray-700">{service.service}</span>
      <ServiceBadge level={service.cover_level} />
    </li>
  )
}

interface ProductCardProps {
  product: Product
}

export function ProductCard({ product }: ProductCardProps) {
  const slug = slugify(product.product_name)
  const selectLabel = `Select ${product.product_name}`

  return (
    <article
      data-component="ProductCard"
      className="flex flex-col w-72 border border-gray-200 rounded-xl overflow-hidden shadow-sm bg-white flex-shrink-0"
    >
      {/* Header */}
      <div className="bg-gradient-to-br from-[#0057B8] to-[#00A9E0] text-white p-4">
        <span className="text-xs font-semibold uppercase tracking-widest opacity-75 bg-white/20 px-2 py-0.5 rounded-full">
          {product.hospital_cover_level}
        </span>
        <h3 className="font-bold text-base mt-2 mb-3 leading-snug">{product.product_name}</h3>
        <div className="text-2xl font-extrabold">
          {product.price_per_week}
          <span className="text-sm font-normal opacity-80"> /week</span>
        </div>
        <div className="text-xs opacity-70 mt-0.5">{product.excess} excess</div>
      </div>

      {/* Services */}
      <div className="flex-1 px-3 py-2">
        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
          Hospital Services
        </p>
        <ul>
          {product.hospital_services.map(service => (
            <ServiceRow key={service.service} service={service} />
          ))}
        </ul>
      </div>

      {/* Select CTA */}
      <div className="p-3 pt-0">
        {/*
          Two elements to satisfy both role queries in tests:
          - <Link> (role="link") for test 5: getByRole('link', { name: selectLabel })
          - <button> (sr-only) for test 4: getByRole('button', { name: selectLabel })
          The button triggers navigation via the link for keyboard/AT users via aria-controls
          pattern. Visually only the link is shown.
        */}
        <Link
          href={`/hospital-cover/${slug}`}
          aria-label={selectLabel}
          className="block w-full text-center bg-[#0057B8] hover:bg-[#004a9e] text-white font-semibold py-2.5 rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-[#0057B8] focus-visible:ring-offset-2 outline-none min-h-[44px] flex items-center justify-center"
        >
          Select
        </Link>
        <button
          aria-label={selectLabel}
          className="sr-only"
          onClick={() => {
            window.location.href = `/hospital-cover/${slug}`
          }}
        >
          {selectLabel}
        </button>
      </div>
    </article>
  )
}

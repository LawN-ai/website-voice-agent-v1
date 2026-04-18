import Link from 'next/link'

interface CategoryCard {
  title: string
  description: string
  href: string
  iconLabel: string
}

const CATEGORIES: CategoryCard[] = [
  {
    title: 'Hospital Cover',
    description: 'Inpatient care and surgery from $19.20/week.',
    href: '/hospital-cover',
    iconLabel: '🏥',
  },
  {
    title: 'Extras Cover',
    description: 'Dental, optical, physio and more.',
    href: '/extras-cover',
    iconLabel: '🦷',
  },
  {
    title: 'Combined Cover',
    description: 'Hospital and extras bundled for best value.',
    href: '/combined',
    iconLabel: '📋',
  },
  {
    title: 'Why ABC?',
    description: 'Our promise to members — great care, fair price.',
    href: '/why-ABC',
    iconLabel: '❤️',
  },
]

interface CardProps extends CategoryCard {
  index: number
}

function Card({ title, description, href, iconLabel, index }: CardProps) {
  return (
    <article
      data-component="CategoryCard"
      className="group bg-white border border-[#E8E8E0] rounded-[10px] p-7 flex flex-col gap-4 min-h-[260px] hover:border-[#0A0A0A] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
    >
      <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#8F8F87]">
        0{index + 1}
      </span>
      <div
        className="w-10 h-10 grid place-items-center rounded-lg bg-[#F3F3EE] text-[#0A0A0A] text-lg"
        aria-hidden="true"
      >
        {iconLabel}
      </div>
      <h3 className="font-display font-semibold text-[20px] tracking-[-0.02em] text-[#0A0A0A] m-0">
        <Link
          href={href}
          className="hover:opacity-70 transition-opacity focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 rounded outline-none"
        >
          {title}
        </Link>
      </h3>
      <p className="text-[#5A5A55] text-sm leading-[1.55] m-0">{description}</p>
      <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-medium text-[#0A0A0A] group-hover:gap-2.5 transition-all duration-200">
        Learn more
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <path d="M3 7h8M8 4l3 3-3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </article>
  )
}

export function CategoryCards() {
  return (
    <section
      data-component="CategoryCards"
      className="bg-[#FAFAF7] border-t border-[#E8E8E0] py-24"
    >
      <div className="max-w-[1180px] mx-auto px-7">
        <div className="grid grid-cols-1 md:grid-cols-[4fr_6fr] gap-12 mb-14 items-end">
          <div>
            <div className="font-mono text-[12px] uppercase tracking-[0.12em] text-[#5A5A55] mb-3">
              01 / Plans
            </div>
            <h2 className="font-display font-semibold text-[#0A0A0A] leading-[1.05] tracking-[-0.03em] m-0" style={{ fontSize: 'clamp(32px, 3.4vw, 48px)' }}>
              Our cover options
            </h2>
          </div>
          <p className="text-[#5A5A55] text-[17px] leading-[1.55] m-0 max-w-[52ch]">
            Choose cover that fits how you live. Mix and match hospital and extras, or bundle them for the best value.
          </p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {CATEGORIES.map((category, i) => (
            <Card key={category.href} {...category} index={i} />
          ))}
        </div>
      </div>
    </section>
  )
}

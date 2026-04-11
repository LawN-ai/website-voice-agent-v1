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
    title: 'Why Dupa?',
    description: 'Our promise to members — great care, fair price.',
    href: '/why-dupa',
    iconLabel: '❤️',
  },
]

function Card({ title, description, href, iconLabel }: CategoryCard) {
  return (
    <article data-component="CategoryCard" className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-md transition-shadow">
      <div className="text-3xl mb-3" aria-hidden="true">{iconLabel}</div>
      <h3 className="font-semibold text-gray-900 mb-1">
        <Link
          href={href}
          className="hover:text-[#0057B8] focus-visible:ring-2 focus-visible:ring-[#0057B8] focus-visible:ring-offset-2 rounded outline-none"
        >
          {title}
        </Link>
      </h3>
      <p className="text-gray-500 text-sm">{description}</p>
    </article>
  )
}

export function CategoryCards() {
  return (
    <section data-component="CategoryCards" className="bg-gray-50 py-12 md:py-16">
      <div className="max-w-6xl mx-auto px-4">
        <h2 className="text-2xl font-bold text-gray-900 mb-8">Our cover options</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
          {CATEGORIES.map(category => (
            <Card key={category.href} {...category} />
          ))}
        </div>
      </div>
    </section>
  )
}

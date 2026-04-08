import { Button } from '@/components/ui/button'

export function HeroBanner() {
  return (
    <section
      data-component="HeroBanner"
      className="bg-[#EAF4FB]"
      aria-labelledby="hero-heading"
    >
      <div className="max-w-6xl mx-auto px-4 py-12 md:py-20 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        {/* Text column */}
        <div>
          <h1
            id="hero-heading"
            className="text-3xl md:text-4xl font-bold text-gray-900 leading-tight mb-4"
          >
            Health cover you can trust
          </h1>
          <p className="text-gray-600 text-lg mb-8">
            Flexible plans for individuals and families at every stage of life.
          </p>
          <Button
            className="bg-[#0057B8] hover:bg-[#004a9e] text-white px-8 py-3 text-base font-semibold focus-visible:ring-2 focus-visible:ring-[#0057B8] focus-visible:ring-offset-2"
            aria-label="Get a quote (placeholder)"
          >
            Get a Quote
          </Button>
        </div>

        {/* Image placeholder column */}
        <div
          className="hidden md:flex bg-blue-100 rounded-xl items-center justify-center h-64"
          aria-hidden="true"
        >
          <span className="text-blue-300 text-sm italic">[ hero image placeholder ]</span>
        </div>
      </div>
    </section>
  )
}

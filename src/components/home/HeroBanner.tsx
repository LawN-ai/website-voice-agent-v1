import Link from 'next/link'
import { Button } from '@/components/ui/button'

function HeroArt() {
  return (
    <div
      className="relative aspect-[5/4] rounded-[14px] bg-white border border-[#E8E8E0] p-7 overflow-hidden"
      aria-hidden="true"
      style={{
        background:
          'radial-gradient(60% 50% at 85% 15%, color-mix(in oklch, oklch(0.58 0.12 155) 14%, transparent), transparent 70%), radial-gradient(50% 40% at 15% 90%, color-mix(in oklch, oklch(0.58 0.12 155) 10%, transparent), transparent 70%), #FFFFFF',
      }}
    >
      {/* Coverage ring */}
      <div className="flex items-center gap-3.5">
        <svg width="56" height="56" viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="15.5" fill="none" stroke="#E8E8E0" strokeWidth="3" />
          <circle
            cx="18" cy="18" r="15.5"
            fill="none"
            stroke="oklch(0.58 0.12 155)"
            strokeWidth="3"
            strokeDasharray="78 100"
            strokeDashoffset="0"
            transform="rotate(-90 18 18)"
            strokeLinecap="round"
          />
        </svg>
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#8F8F87]">Cover level</div>
          <div className="font-display font-semibold text-[22px] tracking-[-0.02em]">Gold · 100%</div>
        </div>
      </div>

      {/* Service tickers */}
      <div className="absolute top-[110px] left-7 right-7 flex flex-col gap-2">
        {[
          { name: 'Accommodation', dots: [true, true, true, true] },
          { name: 'Rehabilitation', dots: [true, true, true, true] },
          { name: 'Palliative care', dots: [true, true, true, false] },
          { name: 'Cataracts', dots: [true, true, false, false] },
        ].map(row => (
          <div
            key={row.name}
            className="flex items-center justify-between px-3.5 py-2.5 bg-[#FAFAF7] border border-[#E8E8E0] rounded-[6px] text-[13px]"
          >
            <span className="text-[#0A0A0A]">{row.name}</span>
            <span className="flex gap-[3px]">
              {row.dots.map((on, i) => (
                <span
                  key={i}
                  className="block w-1.5 h-1.5 rounded-full"
                  style={{ background: on ? 'oklch(0.58 0.12 155)' : '#E8E8E0' }}
                />
              ))}
            </span>
          </div>
        ))}
      </div>

      {/* Premium card */}
      <div className="absolute bottom-7 left-7 right-7 bg-[#FAFAF7] border border-[#E8E8E0] rounded-[10px] p-5 grid grid-cols-[1fr_auto] gap-2 items-end">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#8F8F87]">Estimated premium</div>
          <div className="font-display font-semibold text-[42px] tracking-[-0.03em] leading-none">
            $19.20<small className="text-sm text-[#5A5A55] font-medium tracking-normal">/week</small>
          </div>
        </div>
        <span
          className="text-xs font-medium px-2.5 py-1 rounded-full"
          style={{
            background: 'oklch(0.94 0.04 155)',
            color: 'oklch(0.38 0.09 155)',
          }}
        >
          Included
        </span>
      </div>
    </div>
  )
}

export function HeroBanner() {
  return (
    <section
      data-component="HeroBanner"
      className="bg-[#FAFAF7] py-24 md:py-24 overflow-hidden"
      aria-labelledby="hero-heading"
    >
      <div className="max-w-[1180px] mx-auto px-7 grid grid-cols-1 md:grid-cols-2 gap-20 items-center">
        {/* Text column */}
        <div>
          <span className="inline-flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.08em] text-[#5A5A55] px-2.5 py-1.5 border border-[#E8E8E0] rounded-full bg-white mb-6">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{
                background: 'oklch(0.58 0.12 155)',
                boxShadow: '0 0 0 3px color-mix(in oklch, oklch(0.58 0.12 155) 20%, transparent)',
              }}
            />
            Open for 2026 rates
          </span>
          <h1
            id="hero-heading"
            className="font-display font-semibold text-[#0A0A0A] leading-[1.02] tracking-[-0.035em] mb-5"
            style={{ fontSize: 'clamp(40px, 5.2vw, 72px)' }}
          >
            Health cover you can trust
          </h1>
          <p className="text-[#5A5A55] text-lg leading-[1.55] mb-8 max-w-[44ch]">
            Flexible plans for individuals and families at every stage of life.
          </p>
          <div className="flex gap-3 flex-wrap items-center">
            <Button
              className="inline-flex items-center gap-2 px-[18px] py-2.5 rounded-[10px] bg-[#0A0A0A] text-[#FAFAF7] text-sm font-medium hover:-translate-y-px transition-transform focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 outline-none h-auto"
              aria-label="Get a quote"
            >
              Get a Quote →
            </Button>
            <Link
              href="/hospital-cover"
              className="inline-flex items-center gap-2 px-[18px] py-2.5 rounded-[10px] border border-[#E8E8E0] text-[#0A0A0A] text-sm font-medium hover:border-[#0A0A0A] transition-colors focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 outline-none"
            >
              Compare plans
            </Link>
          </div>
        </div>

        {/* Hero art — hidden on small screens */}
        <div className="hidden md:block">
          <HeroArt />
        </div>
      </div>
    </section>
  )
}

# Extras Cover Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an `/extras-cover` product listing and detail page that fully reuses the hospital-cover UI components via a shared `CoverProduct` display interface.

**Architecture:** Introduce `CoverProduct` / `CoverService` as the shared display types in `products.ts`. Add `ExtrasProduct` / `ExtrasService` raw types plus adapter functions (`toHospitalCoverProduct`, `toExtrasCoverProduct`). Refactor the four shared components (`ProductCard`, `ProductCarousel`, `ProductHeader`, `ServicesList`) to consume `CoverProduct` only. Hospital and extras pages both call their respective adapters before passing data to components.

**Tech Stack:** Next.js 16, React 19, TypeScript, Jest, Tailwind CSS

---

## File Map

| Action | Path | Responsibility |
|--------|------|----------------|
| Modify | `src/lib/products.ts` | Add `ExtrasProduct`, `ExtrasService`, `CoverProduct`, `CoverService`, adapter and getter functions |
| Modify | `src/lib/products.test.ts` | Add tests for new extras getters and adapters |
| Modify | `src/components/hospital-cover/ProductCard.tsx` | Switch from `Product` to `CoverProduct` |
| Modify | `src/components/hospital-cover/ProductCard.test.tsx` | Use `toHospitalCoverProduct` adapter |
| Modify | `src/components/hospital-cover/ProductCarousel.tsx` | Switch to `CoverProduct[]`, add `ariaLabel` / `heading` props |
| Modify | `src/components/hospital-cover/ProductCarousel.test.tsx` | Pass adapted products + new props |
| Modify | `src/components/product/ProductHeader.tsx` | Switch from `Product` to `CoverProduct` |
| Modify | `src/components/product/ProductHeader.test.tsx` | Use `toHospitalCoverProduct` adapter |
| Modify | `src/components/product/ServicesList.tsx` | Switch from `Product` / `HospitalService` to `CoverProduct` / `CoverService` |
| Modify | `src/components/product/ServicesList.test.tsx` | Use `toHospitalCoverProduct` adapter |
| Modify | `src/app/hospital-cover/page.tsx` | Call `toHospitalCoverProduct` before passing to carousel |
| Modify | `src/app/hospital-cover/[slug]/page.tsx` | Call `toHospitalCoverProduct` before passing to header/services |
| Create | `src/app/extras-cover/page.tsx` | Extras listing page |
| Create | `src/app/extras-cover/[slug]/page.tsx` | Extras detail page |
| Modify | `src/components/layout/Navbar.tsx` | Update Extras nav link to `/extras-cover` |
| Modify | `src/components/home/CategoryCards.tsx` | Update Extras card href to `/extras-cover` |

---

### Task 1: Extend `products.ts` with extras types, adapters, and getter functions

**Files:**
- Modify: `src/lib/products.ts`
- Modify: `src/lib/products.test.ts`

- [ ] **Step 1: Add new tests to `src/lib/products.test.ts`**

Append the following describe blocks to the existing file (after the existing `getProductBySlug` describe):

```ts
import {
  getProducts,
  slugify,
  getProductBySlug,
  getExtrasProducts,
  getExtrasProductBySlug,
  toHospitalCoverProduct,
  toExtrasCoverProduct,
} from './products'

// --- existing tests stay unchanged above this line ---

describe('getExtrasProducts', () => {
  it('returns an array of 11 products', () => {
    const products = getExtrasProducts()
    expect(products).toHaveLength(11)
  })

  it('each product has required fields', () => {
    const products = getExtrasProducts()
    products.forEach(p => {
      expect(p.product_name).toBeTruthy()
      expect(p.extras_cover_level).toBeTruthy()
      expect(p.price_per_week).toBeTruthy()
      expect(p.extras_services).toHaveLength(27)
    })
  })
})

describe('getExtrasProductBySlug', () => {
  it('finds the correct product by slug', () => {
    const product = getExtrasProductBySlug('top-extras')
    expect(product?.product_name).toBe('Top Extras')
  })

  it('returns undefined for unknown slug', () => {
    expect(getExtrasProductBySlug('not-a-product')).toBeUndefined()
  })
})

describe('toHospitalCoverProduct', () => {
  it('maps product name and price', () => {
    const raw = getProducts()[0]
    const result = toHospitalCoverProduct(raw)
    expect(result.product_name).toBe(raw.product_name)
    expect(result.price_per_week).toBe(raw.price_per_week)
  })

  it('maps cover_level_label from hospital_cover_level', () => {
    const raw = getProducts()[0]
    const result = toHospitalCoverProduct(raw)
    expect(result.cover_level_label).toBe(raw.hospital_cover_level)
  })

  it('maps excess', () => {
    const raw = getProducts()[0]
    const result = toHospitalCoverProduct(raw)
    expect(result.excess).toBe(raw.excess)
  })

  it('maps services from hospital_services', () => {
    const raw = getProducts()[0]
    const result = toHospitalCoverProduct(raw)
    expect(result.services).toBe(raw.hospital_services)
  })

  it('sets cover_type to hospital', () => {
    const result = toHospitalCoverProduct(getProducts()[0])
    expect(result.cover_type).toBe('hospital')
  })
})

describe('toExtrasCoverProduct', () => {
  it('maps product name and price', () => {
    const raw = getExtrasProducts()[0]
    const result = toExtrasCoverProduct(raw)
    expect(result.product_name).toBe(raw.product_name)
    expect(result.price_per_week).toBe(raw.price_per_week)
  })

  it('maps cover_level_label from extras_cover_level', () => {
    const raw = getExtrasProducts()[0]
    const result = toExtrasCoverProduct(raw)
    expect(result.cover_level_label).toBe(raw.extras_cover_level)
  })

  it('excess is undefined', () => {
    const result = toExtrasCoverProduct(getExtrasProducts()[0])
    expect(result.excess).toBeUndefined()
  })

  it('maps services from extras_services', () => {
    const raw = getExtrasProducts()[0]
    const result = toExtrasCoverProduct(raw)
    expect(result.services).toBe(raw.extras_services)
  })

  it('sets cover_type to extras', () => {
    const result = toExtrasCoverProduct(getExtrasProducts()[0])
    expect(result.cover_type).toBe('extras')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx jest src/lib/products.test.ts
```

Expected: failures on all new `describe` blocks — `getExtrasProducts`, `getExtrasProductBySlug`, `toHospitalCoverProduct`, `toExtrasCoverProduct` not defined.

- [ ] **Step 3: Replace `src/lib/products.ts` with the full updated file**

```ts
import productsData from '@/data/bupa_hospital_cover_products.json'
import extrasData from '@/data/bupa_extras_cover_products.json'

export interface HospitalService {
  service: string
  cover_level: 'included' | 'restricted' | 'excluded'
}

export interface Product {
  product_name: string
  hospital_cover_level: string
  price_per_week: string
  excess: string
  hospital_services: HospitalService[]
}

export interface ExtrasService {
  service: string
  cover_level: 'included' | 'excluded'
}

export interface ExtrasProduct {
  product_name: string
  extras_cover_level: string
  price_per_week: string
  extras_services: ExtrasService[]
}

export interface CoverService {
  service: string
  cover_level: 'included' | 'restricted' | 'excluded'
}

export interface CoverProduct {
  product_name: string
  cover_level_label: string
  price_per_week: string
  excess?: string
  services: CoverService[]
  cover_type: 'hospital' | 'extras'
}

export function getProducts(): Product[] {
  return productsData as Product[]
}

export function getExtrasProducts(): ExtrasProduct[] {
  return extrasData as ExtrasProduct[]
}

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function getProductBySlug(slug: string): Product | undefined {
  return getProducts().find(p => slugify(p.product_name) === slug)
}

export function getExtrasProductBySlug(slug: string): ExtrasProduct | undefined {
  return getExtrasProducts().find(p => slugify(p.product_name) === slug)
}

export function toHospitalCoverProduct(p: Product): CoverProduct {
  return {
    product_name: p.product_name,
    cover_level_label: p.hospital_cover_level,
    price_per_week: p.price_per_week,
    excess: p.excess,
    services: p.hospital_services,
    cover_type: 'hospital',
  }
}

export function toExtrasCoverProduct(p: ExtrasProduct): CoverProduct {
  return {
    product_name: p.product_name,
    cover_level_label: p.extras_cover_level,
    price_per_week: p.price_per_week,
    services: p.extras_services,
    cover_type: 'extras',
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx jest src/lib/products.test.ts
```

Expected: all tests pass (existing + new).

- [ ] **Step 5: Commit**

```bash
git add src/lib/products.ts src/lib/products.test.ts
git commit -m "feat: add CoverProduct shared type and extras functions to products.ts"
```

---

### Task 2: Update `ProductCard` to use `CoverProduct`

**Files:**
- Modify: `src/components/hospital-cover/ProductCard.test.tsx`
- Modify: `src/components/hospital-cover/ProductCard.tsx`

- [ ] **Step 1: Replace `src/components/hospital-cover/ProductCard.test.tsx`**

```tsx
import { render, screen } from '@testing-library/react'
import { ProductCard } from './ProductCard'
import { getProducts, toHospitalCoverProduct, slugify } from '@/lib/products'

const goldProduct = toHospitalCoverProduct(
  getProducts().find(p => p.product_name === 'Gold Comprehensive Hospital')!
)
const basicProduct = toHospitalCoverProduct(
  getProducts().find(p => p.product_name === 'Basic Accident Only Hospital')!
)

describe('ProductCard', () => {
  it('renders the product name', () => {
    render(<ProductCard product={goldProduct} />)
    expect(screen.getByText('Gold Comprehensive Hospital')).toBeInTheDocument()
  })

  it('renders the price', () => {
    render(<ProductCard product={goldProduct} />)
    expect(screen.getByText(/\$72\.58/)).toBeInTheDocument()
  })

  it('renders all 30 services', () => {
    render(<ProductCard product={goldProduct} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(30)
  })

  it('Select button has accessible aria-label with product name', () => {
    render(<ProductCard product={goldProduct} />)
    expect(
      screen.getByRole('link', { name: /select gold comprehensive hospital/i })
    ).toBeInTheDocument()
  })

  it('Select button links to correct slug URL', () => {
    render(<ProductCard product={goldProduct} />)
    const link = screen.getByRole('link', { name: /select gold comprehensive hospital/i })
    expect(link).toHaveAttribute('href', `/hospital-cover/${slugify(goldProduct.product_name)}`)
  })

  it('shows Included badge for included services', () => {
    render(<ProductCard product={goldProduct} />)
    const includedBadges = screen.getAllByText('Included')
    expect(includedBadges.length).toBeGreaterThan(0)
  })

  it('shows Restricted and Excluded badges for basic product', () => {
    render(<ProductCard product={basicProduct} />)
    expect(screen.getAllByText('Restricted').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Excluded').length).toBeGreaterThan(0)
  })

  it('renders excess when present', () => {
    render(<ProductCard product={goldProduct} />)
    expect(screen.getByText(/excess/i)).toBeInTheDocument()
  })

  it('does not render excess line for extras product', () => {
    const { getExtrasProducts, toExtrasCoverProduct } = require('@/lib/products')
    const extrasProduct = toExtrasCoverProduct(getExtrasProducts()[0])
    render(<ProductCard product={extrasProduct} />)
    expect(screen.queryByText(/excess/i)).not.toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest src/components/hospital-cover/ProductCard.test.tsx
```

Expected: type errors or runtime errors — `ProductCard` still expects `Product`, not `CoverProduct`.

- [ ] **Step 3: Replace `src/components/hospital-cover/ProductCard.tsx`**

```tsx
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
      className={`text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${BADGE_CONFIG[level].style}`}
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
    <article
      data-component="ProductCard"
      className="flex flex-col w-72 border border-gray-200 rounded-xl overflow-hidden shadow-sm bg-white flex-shrink-0"
    >
      {/* Header */}
      <div className="bg-gradient-to-br from-[#0057B8] to-[#00A9E0] text-white p-4">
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

      {/* Services */}
      <div className="flex-1 px-3 py-2">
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
      <div className="p-3 pt-0">
        <Link
          href={`/${product.cover_type}-cover/${slug}`}
          aria-label={selectLabel}
          className="block w-full text-center bg-[#0057B8] hover:bg-[#004a9e] text-white font-semibold py-2.5 rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-[#0057B8] focus-visible:ring-offset-2 outline-none min-h-[44px] flex items-center justify-center"
        >
          Select
        </Link>
      </div>
    </article>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx jest src/components/hospital-cover/ProductCard.test.tsx
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/hospital-cover/ProductCard.tsx src/components/hospital-cover/ProductCard.test.tsx
git commit -m "refactor: update ProductCard to use shared CoverProduct interface"
```

---

### Task 3: Update `ProductCarousel` to use `CoverProduct[]` with `ariaLabel` and `heading` props

**Files:**
- Modify: `src/components/hospital-cover/ProductCarousel.test.tsx`
- Modify: `src/components/hospital-cover/ProductCarousel.tsx`

- [ ] **Step 1: Replace `src/components/hospital-cover/ProductCarousel.test.tsx`**

```tsx
import { render, screen } from '@testing-library/react'
import { ProductCarousel } from './ProductCarousel'
import { getProducts, toHospitalCoverProduct } from '@/lib/products'

const products = getProducts().map(toHospitalCoverProduct)

describe('ProductCarousel', () => {
  it('renders all 8 product cards', () => {
    render(
      <ProductCarousel
        products={products}
        ariaLabel="Hospital cover products"
        heading="Choose your hospital cover"
      />
    )
    expect(screen.getAllByRole('article')).toHaveLength(8)
  })

  it('has an accessible region label', () => {
    render(
      <ProductCarousel
        products={products}
        ariaLabel="Hospital cover products"
        heading="Choose your hospital cover"
      />
    )
    expect(
      screen.getByRole('region', { name: /hospital cover products/i })
    ).toBeInTheDocument()
  })

  it('renders previous and next buttons', () => {
    render(
      <ProductCarousel
        products={products}
        ariaLabel="Hospital cover products"
        heading="Choose your hospital cover"
      />
    )
    expect(screen.getByRole('button', { name: /previous product/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /next product/i })).toBeInTheDocument()
  })

  it('previous button is disabled at the start', () => {
    render(
      <ProductCarousel
        products={products}
        ariaLabel="Hospital cover products"
        heading="Choose your hospital cover"
      />
    )
    expect(screen.getByRole('button', { name: /previous product/i })).toBeDisabled()
  })

  it('renders the heading', () => {
    render(
      <ProductCarousel
        products={products}
        ariaLabel="Hospital cover products"
        heading="Choose your hospital cover"
      />
    )
    expect(screen.getByRole('heading', { name: /choose your hospital cover/i })).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest src/components/hospital-cover/ProductCarousel.test.tsx
```

Expected: type errors — `ProductCarousel` does not accept `ariaLabel` / `heading` props; `products` is `CoverProduct[]` but component still expects `Product[]`.

- [ ] **Step 3: Replace `src/components/hospital-cover/ProductCarousel.tsx`**

```tsx
'use client'

import { useRef, useState, useCallback, useEffect } from 'react'
import { CoverProduct, slugify } from '@/lib/products'
import { ProductCard } from './ProductCard'

interface ProductCarouselProps {
  products: CoverProduct[]
  ariaLabel: string
  heading: string
}

interface ArrowButtonProps {
  direction: 'prev' | 'next'
  onClick: () => void
  disabled: boolean
}

function ArrowButton({ direction, onClick, disabled }: ArrowButtonProps) {
  const label = direction === 'prev' ? 'Previous product' : 'Next product'

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-white border border-gray-200 shadow-sm text-[#0057B8] hover:bg-[#EAF4FB] disabled:opacity-30 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-[#0057B8] focus-visible:ring-offset-2 outline-none flex-shrink-0 self-center"
    >
      {direction === 'prev' ? (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  )
}

const GAP_PX = 16

function getCardWidth(container: HTMLElement): number {
  const firstCard = container.querySelector('[data-component="ProductCard"]') as HTMLElement | null
  return firstCard ? firstCard.offsetWidth + GAP_PX : 288
}

export function ProductCarousel({ products, ariaLabel, heading }: ProductCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [atStart, setAtStart] = useState(true)
  const [atEnd, setAtEnd] = useState(false)

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    setAtStart(el.scrollLeft <= 0)
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 1)
  }, [])

  useEffect(() => {
    updateScrollState()
  }, [updateScrollState])

  const scrollBy = useCallback((direction: 'prev' | 'next') => {
    const el = scrollRef.current
    if (!el) return
    const cardWidth = getCardWidth(el)
    el.scrollBy({ left: direction === 'next' ? cardWidth : -cardWidth, behavior: 'smooth' })
  }, [])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      scrollBy('next')
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      scrollBy('prev')
    }
  }, [scrollBy])

  const handleScrollPrev = useCallback(() => scrollBy('prev'), [scrollBy])
  const handleScrollNext = useCallback(() => scrollBy('next'), [scrollBy])

  return (
    <section
      data-component="ProductCarousel"
      aria-label={ariaLabel}
      className="py-10 md:py-16 bg-gray-50"
    >
      <div className="max-w-6xl mx-auto px-4">
        <h2 className="text-2xl font-bold text-gray-900 mb-8">{heading}</h2>
        <div className="flex items-start gap-3">
          <ArrowButton direction="prev" onClick={handleScrollPrev} disabled={atStart} />

          <div
            ref={scrollRef}
            onScroll={updateScrollState}
            onKeyDown={handleKeyDown}
            className="flex gap-4 overflow-x-auto scroll-smooth pb-4 flex-1 focus:outline-none [scroll-snap-type:x_mandatory]"
            tabIndex={0}
            aria-label="Scroll through products using arrow keys"
          >
            {products.map(product => (
              <div key={slugify(product.product_name)} className="snap-start">
                <ProductCard product={product} />
              </div>
            ))}
          </div>

          <ArrowButton direction="next" onClick={handleScrollNext} disabled={atEnd} />
        </div>
      </div>
    </section>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx jest src/components/hospital-cover/ProductCarousel.test.tsx
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/hospital-cover/ProductCarousel.tsx src/components/hospital-cover/ProductCarousel.test.tsx
git commit -m "refactor: update ProductCarousel to use CoverProduct with ariaLabel and heading props"
```

---

### Task 4: Update `ProductHeader` to use `CoverProduct`

**Files:**
- Modify: `src/components/product/ProductHeader.test.tsx`
- Modify: `src/components/product/ProductHeader.tsx`

- [ ] **Step 1: Replace `src/components/product/ProductHeader.test.tsx`**

```tsx
import { render, screen } from '@testing-library/react'
import { ProductHeader } from './ProductHeader'
import { getProducts, toHospitalCoverProduct } from '@/lib/products'

const product = toHospitalCoverProduct(
  getProducts().find(p => p.product_name === 'Gold Comprehensive Hospital')!
)

describe('ProductHeader', () => {
  it('renders the product name as a heading', () => {
    render(<ProductHeader product={product} />)
    expect(screen.getByRole('heading', { name: /gold comprehensive hospital/i })).toBeInTheDocument()
  })

  it('renders the price', () => {
    render(<ProductHeader product={product} />)
    expect(screen.getByText(/\$72\.58/)).toBeInTheDocument()
  })

  it('renders the tier label', () => {
    render(<ProductHeader product={product} />)
    expect(screen.getByText('Gold')).toBeInTheDocument()
  })

  it('renders category label as Hospital Cover', () => {
    render(<ProductHeader product={product} />)
    expect(screen.getByText(/hospital cover/i)).toBeInTheDocument()
  })

  it('renders excess when present', () => {
    render(<ProductHeader product={product} />)
    expect(screen.getByText(/excess per person/i)).toBeInTheDocument()
  })

  it('renders Join Now button with accessible aria-label', () => {
    render(<ProductHeader product={product} />)
    expect(
      screen.getByRole('button', { name: /join now — gold comprehensive hospital/i })
    ).toBeInTheDocument()
  })

  it('Join Now button is not disabled', () => {
    render(<ProductHeader product={product} />)
    const btn = screen.getByRole('button', { name: /join now/i })
    expect(btn).not.toBeDisabled()
  })

  it('does not render excess line for extras product', () => {
    const { getExtrasProducts, toExtrasCoverProduct } = require('@/lib/products')
    const extrasProduct = toExtrasCoverProduct(getExtrasProducts()[0])
    render(<ProductHeader product={extrasProduct} />)
    expect(screen.queryByText(/excess per person/i)).not.toBeInTheDocument()
  })

  it('renders category label as Extras Cover for extras product', () => {
    const { getExtrasProducts, toExtrasCoverProduct } = require('@/lib/products')
    const extrasProduct = toExtrasCoverProduct(getExtrasProducts()[0])
    render(<ProductHeader product={extrasProduct} />)
    expect(screen.getByText(/extras cover/i)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest src/components/product/ProductHeader.test.tsx
```

Expected: type errors or runtime failures — `ProductHeader` still expects `Product`.

- [ ] **Step 3: Replace `src/components/product/ProductHeader.tsx`**

```tsx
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
        <span className="text-xs font-bold text-[#0057B8] uppercase tracking-widest">
          <span>{product.cover_level_label}</span>
          {` · ${categoryLabel}`}
        </span>
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mt-1 mb-4">
          {product.product_name}
        </h1>
        <div className="flex flex-col md:flex-row md:items-center gap-4 md:gap-8">
          <div>
            <span className="text-3xl font-extrabold text-[#0057B8]">
              {product.price_per_week}
            </span>
            <span className="text-gray-500 text-sm ml-1">/week</span>
            {product.excess && (
              <p className="text-gray-500 text-sm mt-0.5">{product.excess} excess per person</p>
            )}
          </div>
          <Button
            className="bg-[#0057B8] hover:bg-[#004a9e] text-white font-semibold px-8 py-3 text-base min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#0057B8] focus-visible:ring-offset-2"
            aria-label={`Join Now — ${product.product_name}`}
          >
            Join Now
          </Button>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx jest src/components/product/ProductHeader.test.tsx
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/product/ProductHeader.tsx src/components/product/ProductHeader.test.tsx
git commit -m "refactor: update ProductHeader to use shared CoverProduct interface"
```

---

### Task 5: Update `ServicesList` to use `CoverProduct`

**Files:**
- Modify: `src/components/product/ServicesList.test.tsx`
- Modify: `src/components/product/ServicesList.tsx`

- [ ] **Step 1: Replace `src/components/product/ServicesList.test.tsx`**

```tsx
import { render, screen } from '@testing-library/react'
import { ServicesList } from './ServicesList'
import { getProducts, toHospitalCoverProduct } from '@/lib/products'

const goldProduct = toHospitalCoverProduct(
  getProducts().find(p => p.product_name === 'Gold Comprehensive Hospital')!
)
const basicProduct = toHospitalCoverProduct(
  getProducts().find(p => p.product_name === 'Basic Accident Only Hospital')!
)

describe('ServicesList', () => {
  it('renders all 30 services as list items', () => {
    render(<ServicesList product={goldProduct} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(30)
  })

  it('renders Included badges for gold product', () => {
    render(<ServicesList product={goldProduct} />)
    expect(screen.getAllByText('Included').length).toBe(30)
  })

  it('renders Restricted and Excluded badges for basic product', () => {
    render(<ServicesList product={basicProduct} />)
    expect(screen.getAllByText('Restricted').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Excluded').length).toBeGreaterThan(0)
  })

  it('renders Join Now button at the bottom', () => {
    render(<ServicesList product={goldProduct} />)
    expect(
      screen.getByRole('button', { name: /join now — gold comprehensive hospital/i })
    ).toBeInTheDocument()
  })

  it('renders correct number of extras services', () => {
    const { getExtrasProducts, toExtrasCoverProduct } = require('@/lib/products')
    const extrasProduct = toExtrasCoverProduct(getExtrasProducts()[0])
    render(<ServicesList product={extrasProduct} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(27)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest src/components/product/ServicesList.test.tsx
```

Expected: type errors or runtime failures — `ServicesList` still expects `Product`.

- [ ] **Step 3: Replace `src/components/product/ServicesList.tsx`**

```tsx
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
        className={`text-xs font-semibold px-3 py-1 rounded-full whitespace-nowrap ${BADGE_STYLES[service.cover_level]}`}
      >
        {BADGE_LABELS[service.cover_level]}
      </span>
    </li>
  )
}

export function ServicesList({ product }: ServicesListProps) {
  return (
    <div data-component="ServicesList" className="max-w-3xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-gray-900 mb-4">What&apos;s covered</h2>
      <ul className="bg-white border border-gray-200 rounded-xl px-4 mb-8">
        {product.services.map(service => (
          <ServiceRow key={service.service} service={service} />
        ))}
      </ul>
      <Button
        className="w-full bg-[#0057B8] hover:bg-[#004a9e] text-white font-semibold py-3 text-base min-h-[44px] focus-visible:ring-2 focus-visible:ring-[#0057B8] focus-visible:ring-offset-2"
        aria-label={`Join Now — ${product.product_name}`}
      >
        Join Now
      </Button>
    </div>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx jest src/components/product/ServicesList.test.tsx
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/product/ServicesList.tsx src/components/product/ServicesList.test.tsx
git commit -m "refactor: update ServicesList to use shared CoverProduct interface"
```

---

### Task 6: Update hospital-cover pages to use adapter functions

**Files:**
- Modify: `src/app/hospital-cover/page.tsx`
- Modify: `src/app/hospital-cover/[slug]/page.tsx`

- [ ] **Step 1: Replace `src/app/hospital-cover/page.tsx`**

```tsx
import { Metadata } from 'next'
import { getProducts, toHospitalCoverProduct } from '@/lib/products'
import { ProductCarousel } from '@/components/hospital-cover/ProductCarousel'

export const metadata: Metadata = {
  title: 'Hospital Cover | Dupa Health Insurance',
  description: 'Choose from our range of hospital cover plans — from Basic to Gold.',
}

export default function HospitalCoverPage() {
  const products = getProducts().map(toHospitalCoverProduct)

  return (
    <div data-component="HospitalCoverPage">
      <div className="bg-[#0057B8] text-white py-12">
        <div className="max-w-6xl mx-auto px-4">
          <h1 className="text-3xl md:text-4xl font-bold mb-3">Hospital Cover</h1>
          <p className="text-blue-200 text-lg max-w-xl">
            From basic accident cover to comprehensive gold — find the right level of protection for you.
          </p>
        </div>
      </div>
      <ProductCarousel
        products={products}
        ariaLabel="Hospital cover products"
        heading="Choose your hospital cover"
      />
    </div>
  )
}
```

- [ ] **Step 2: Replace `src/app/hospital-cover/[slug]/page.tsx`**

```tsx
import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getProductBySlug, toHospitalCoverProduct } from '@/lib/products'
import { ProductHeader } from '@/components/product/ProductHeader'
import { ServicesList } from '@/components/product/ServicesList'

interface ProductPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params
  const product = getProductBySlug(slug)
  if (!product) return { title: 'Product not found | Dupa Health Insurance' }
  return {
    title: `${product.product_name} | Dupa Health Insurance`,
    description: `${product.hospital_cover_level} hospital cover from ${product.price_per_week} per week.`,
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params
  const product = getProductBySlug(slug)

  if (!product) {
    notFound()
  }

  const coverProduct = toHospitalCoverProduct(product)

  return (
    <div data-component="ProductPage">
      <ProductHeader product={coverProduct} />
      <ServicesList product={coverProduct} />
    </div>
  )
}
```

- [ ] **Step 3: Run TypeScript check to verify no type errors**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Run all tests to verify no regressions**

```bash
npx jest
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/app/hospital-cover/page.tsx "src/app/hospital-cover/[slug]/page.tsx"
git commit -m "refactor: update hospital-cover pages to use toHospitalCoverProduct adapter"
```

---

### Task 7: Add extras-cover pages

**Files:**
- Create: `src/app/extras-cover/page.tsx`
- Create: `src/app/extras-cover/[slug]/page.tsx`

- [ ] **Step 1: Create `src/app/extras-cover/page.tsx`**

```tsx
import { Metadata } from 'next'
import { getExtrasProducts, toExtrasCoverProduct } from '@/lib/products'
import { ProductCarousel } from '@/components/hospital-cover/ProductCarousel'

export const metadata: Metadata = {
  title: 'Extras Cover | Dupa Health Insurance',
  description: 'Choose from our range of extras cover plans — dental, optical, physio and more.',
}

export default function ExtrasCoverPage() {
  const products = getExtrasProducts().map(toExtrasCoverProduct)

  return (
    <div data-component="ExtrasCoverPage">
      <div className="bg-[#0057B8] text-white py-12">
        <div className="max-w-6xl mx-auto px-4">
          <h1 className="text-3xl md:text-4xl font-bold mb-3">Extras Cover</h1>
          <p className="text-blue-200 text-lg max-w-xl">
            From basic dental to comprehensive wellness — find the right extras cover for you.
          </p>
        </div>
      </div>
      <ProductCarousel
        products={products}
        ariaLabel="Extras cover products"
        heading="Choose your extras cover"
      />
    </div>
  )
}
```

- [ ] **Step 2: Create `src/app/extras-cover/[slug]/page.tsx`**

```tsx
import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getExtrasProductBySlug, toExtrasCoverProduct } from '@/lib/products'
import { ProductHeader } from '@/components/product/ProductHeader'
import { ServicesList } from '@/components/product/ServicesList'

interface ProductPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params
  const product = getExtrasProductBySlug(slug)
  if (!product) return { title: 'Product not found | Dupa Health Insurance' }
  return {
    title: `${product.product_name} | Dupa Health Insurance`,
    description: `${product.extras_cover_level} extras cover from ${product.price_per_week} per week.`,
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params
  const product = getExtrasProductBySlug(slug)

  if (!product) {
    notFound()
  }

  const coverProduct = toExtrasCoverProduct(product)

  return (
    <div data-component="ProductPage">
      <ProductHeader product={coverProduct} />
      <ServicesList product={coverProduct} />
    </div>
  )
}
```

- [ ] **Step 3: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Run all tests**

```bash
npx jest
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/app/extras-cover/page.tsx "src/app/extras-cover/[slug]/page.tsx"
git commit -m "feat: add extras-cover listing and detail pages"
```

---

### Task 8: Update navigation links

**Files:**
- Modify: `src/components/layout/Navbar.tsx`
- Modify: `src/components/home/CategoryCards.tsx`

- [ ] **Step 1: Update the `NAV_LINKS` array in `src/components/layout/Navbar.tsx`**

Change the Extras entry from:
```ts
{ label: 'Extras', href: '/extras' },
```
to:
```ts
{ label: 'Extras Cover', href: '/extras-cover' },
```

The full updated `NAV_LINKS` constant:
```ts
const NAV_LINKS = [
  { label: 'Hospital Cover', href: '/hospital-cover' },
  { label: 'Extras Cover', href: '/extras-cover' },
  { label: 'Contact', href: '/contact' },
]
```

- [ ] **Step 2: Update the Extras entry in `CATEGORIES` in `src/components/home/CategoryCards.tsx`**

Change the Extras card from:
```ts
{
  title: 'Extras Cover',
  description: 'Dental, optical, physio and more.',
  href: '/extras',
  iconLabel: '🦷',
},
```
to:
```ts
{
  title: 'Extras Cover',
  description: 'Dental, optical, physio and more.',
  href: '/extras-cover',
  iconLabel: '🦷',
},
```

- [ ] **Step 3: Run all tests**

```bash
npx jest
```

Expected: all tests pass. (Navbar test does not assert on the Extras link, so no test update needed.)

- [ ] **Step 4: Commit**

```bash
git add src/components/layout/Navbar.tsx src/components/home/CategoryCards.tsx
git commit -m "feat: update navigation to point Extras to /extras-cover"
```

---

### Task 9: Update changelog

**Files:**
- Modify: `changelog.md`

- [ ] **Step 1: Add entry for today in `changelog.md`**

Under the `11-APR-2026` date header (create it if it doesn't exist), add:

```
11-APR-2026
- Added extras-cover listing and detail pages at /extras-cover; generalised ProductCard, ProductCarousel, ProductHeader, ServicesList to shared CoverProduct interface
```

- [ ] **Step 2: Commit**

```bash
git add changelog.md
git commit -m "docs: update changelog for extras-cover feature"
```

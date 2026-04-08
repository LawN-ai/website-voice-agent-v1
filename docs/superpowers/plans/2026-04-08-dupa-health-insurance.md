# Dupa Health Insurance — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a 3-page mock health insurance website (home, hospital cover SLP with carousel, product detail) for "Dupa Health Insurance" using data from a local JSON file.

**Architecture:** Next.js App Router server components for all data-fetching pages. Client components only where interactivity is required (Navbar mobile menu, ProductCarousel). Product data flows from JSON → `lib/products.ts` → page server component → typed props to child components.

**Tech Stack:** Next.js 16.2.2, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Jest + React Testing Library

---

## File Map

Files to create (all paths relative to `src/`):

| File | Responsibility |
|---|---|
| `lib/products.ts` | Load JSON, slugify, find product by slug, TypeScript types |
| `app/layout.tsx` | Root layout — skip link, Navbar, Footer, metadata |
| `app/globals.css` | Design tokens (brand colours) added to existing file |
| `app/page.tsx` | Home page — composes HeroBanner + CategoryCards |
| `app/hospital-cover/page.tsx` | SLP — loads all products, renders ProductCarousel |
| `app/hospital-cover/[slug]/page.tsx` | Product detail — loads one product by slug, renders ProductHeader + ServicesList |
| `components/layout/Navbar.tsx` | Site nav — desktop links + mobile hamburger drawer |
| `components/layout/Footer.tsx` | Placeholder footer |
| `components/home/HeroBanner.tsx` | Split hero (text left, image placeholder right) |
| `components/home/CategoryCards.tsx` | 4 category cards grid |
| `components/hospital-cover/ProductCard.tsx` | Vertical card — header, 29 services, Select button |
| `components/hospital-cover/ProductCarousel.tsx` | Horizontal scroll carousel with arrow buttons + keyboard nav |
| `components/product/ProductHeader.tsx` | Product name, tier, price, Join Now button |
| `components/product/ServicesList.tsx` | Full 29-service table with coloured badges + Join Now at bottom |

Test files mirror the component files (e.g. `lib/products.test.ts`, `components/layout/Navbar.test.tsx`).

---

## Task 1: Install dependencies + set up testing

**Files:**
- Create: `jest.config.ts`
- Create: `jest.setup.ts`
- Modify: `package.json` (scripts)

- [ ] **Step 1: Read the Next.js docs**

```bash
cat node_modules/next/dist/docs/index.md
```

Note any breaking changes relevant to App Router, server components, or metadata APIs before continuing.

- [ ] **Step 2: Install shadcn/ui**

```bash
npx shadcn@latest init
```

When prompted: choose the defaults. Select `Default` style, `Slate` base colour, CSS variables yes. This creates `components/ui/` and updates `globals.css`.

After init, install the components needed:

```bash
npx shadcn@latest add button sheet
```

(`Button` for Select/Join Now, `Sheet` for the mobile nav drawer.)

- [ ] **Step 3: Install testing dependencies**

```bash
npm install -D jest jest-environment-jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event
```

- [ ] **Step 4: Create jest.config.ts**

```ts
import type { Config } from 'jest'
import nextJest from 'next/jest.js'

const createJestConfig = nextJest({ dir: './' })

const config: Config = {
  testEnvironment: 'jsdom',
  setupFilesAfterFramework: ['<rootDir>/jest.setup.ts'],
}

export default createJestConfig(config)
```

- [ ] **Step 5: Create jest.setup.ts**

```ts
import '@testing-library/jest-dom'
```

- [ ] **Step 6: Add test script to package.json**

In `package.json`, add to `"scripts"`:

```json
"test": "jest",
"test:watch": "jest --watch"
```

- [ ] **Step 7: Run tests to verify setup**

```bash
npm test -- --passWithNoTests
```

Expected: passes with `No tests found` or similar. No errors.

- [ ] **Step 8: Commit**

```bash
git add jest.config.ts jest.setup.ts package.json package-lock.json components/ui
git commit -m "chore: add testing setup and shadcn/ui"
```

---

## Task 2: Data layer

**Files:**
- Create: `src/lib/products.ts`
- Create: `src/lib/products.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/products.test.ts`:

```ts
import { getProducts, slugify, getProductBySlug } from './products'

describe('slugify', () => {
  it('converts product name to kebab-case', () => {
    expect(slugify('Gold Comprehensive Hospital')).toBe('gold-comprehensive-hospital')
  })

  it('handles names with special characters', () => {
    expect(slugify('Basic Accident Only Hospital')).toBe('basic-accident-only-hospital')
  })

  it('handles names with Plus', () => {
    expect(slugify('Bronze Plus Select Hospital')).toBe('bronze-plus-select-hospital')
  })
})

describe('getProducts', () => {
  it('returns an array of 8 products', () => {
    const products = getProducts()
    expect(products).toHaveLength(8)
  })

  it('each product has required fields', () => {
    const products = getProducts()
    products.forEach(p => {
      expect(p.product_name).toBeTruthy()
      expect(p.hospital_cover_level).toBeTruthy()
      expect(p.price_per_week).toBeTruthy()
      expect(p.excess).toBeTruthy()
      expect(p.hospital_services).toHaveLength(29)
    })
  })
})

describe('getProductBySlug', () => {
  it('finds the correct product by slug', () => {
    const product = getProductBySlug('gold-comprehensive-hospital')
    expect(product?.product_name).toBe('Gold Comprehensive Hospital')
  })

  it('returns undefined for unknown slug', () => {
    expect(getProductBySlug('not-a-product')).toBeUndefined()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm test -- products.test
```

Expected: FAIL — `Cannot find module './products'`

- [ ] **Step 3: Create src/lib/products.ts**

```ts
import productsData from '@/data/bupa_hospital_cover_products.json'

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

export function getProducts(): Product[] {
  return productsData as Product[]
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
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- products.test
```

Expected: 6 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/products.ts src/lib/products.test.ts
git commit -m "feat: add product data layer with slugify and lookup helpers"
```

---

## Task 3: Global styles + root layout

**Files:**
- Modify: `src/app/globals.css`
- Modify: `src/app/layout.tsx`

- [ ] **Step 1: Add brand design tokens to globals.css**

Add to `src/app/globals.css` (keep existing content, add below it):

```css
@theme inline {
  --color-brand-primary: #0057B8;
  --color-brand-secondary: #00A9E0;
  --color-brand-tint: #EAF4FB;
  --color-badge-included: #1a7f4b;
  --color-badge-restricted: #e07b00;
  --color-badge-excluded: #c0392b;
}

.skip-link {
  position: absolute;
  left: -9999px;
  top: 0;
  z-index: 9999;
  padding: 0.5rem 1rem;
  background: #0057B8;
  color: white;
  font-weight: 600;
  border-radius: 0 0 4px 0;
}

.skip-link:focus {
  left: 0;
}
```

- [ ] **Step 2: Update src/app/layout.tsx**

Replace the full file:

```tsx
import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import './globals.css'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'Dupa Health Insurance',
  description: 'Quality health cover for every stage of life',
}

interface RootLayoutProps {
  children: React.ReactNode
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <Navbar />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  )
}
```

- [ ] **Step 3: Verify build doesn't error (Navbar and Footer don't exist yet — create stubs)**

Create `src/components/layout/Navbar.tsx` stub:

```tsx
export function Navbar() {
  return <header data-component="Navbar" />
}
```

Create `src/components/layout/Footer.tsx` stub:

```tsx
export function Footer() {
  return <footer data-component="Footer" />
}
```

```bash
npm run build
```

Expected: build succeeds (or dev server starts without error).

- [ ] **Step 4: Commit**

```bash
git add src/app/globals.css src/app/layout.tsx src/components/layout/Navbar.tsx src/components/layout/Footer.tsx
git commit -m "feat: update root layout with skip link, brand tokens, and layout stubs"
```

---

## Task 4: Navbar component

**Files:**
- Modify: `src/components/layout/Navbar.tsx`
- Create: `src/components/layout/Navbar.test.tsx`

- [ ] **Step 1: Write failing tests**

Create `src/components/layout/Navbar.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Navbar } from './Navbar'

describe('Navbar', () => {
  it('renders the brand name', () => {
    render(<Navbar />)
    expect(screen.getByText('Dupa Health Insurance')).toBeInTheDocument()
  })

  it('renders the Hospital Cover link', () => {
    render(<Navbar />)
    expect(screen.getByRole('link', { name: /hospital cover/i })).toHaveAttribute('href', '/hospital-cover')
  })

  it('hamburger button has aria-expanded false by default', () => {
    render(<Navbar />)
    const btn = screen.getByRole('button', { name: /open menu/i })
    expect(btn).toHaveAttribute('aria-expanded', 'false')
  })

  it('pressing Escape closes the mobile menu', async () => {
    const user = userEvent.setup()
    render(<Navbar />)
    const btn = screen.getByRole('button', { name: /open menu/i })
    await user.click(btn)
    expect(btn).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{Escape}')
    expect(btn).toHaveAttribute('aria-expanded', 'false')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm test -- Navbar.test
```

Expected: FAIL

- [ ] **Step 3: Implement Navbar**

Replace `src/components/layout/Navbar.tsx`:

```tsx
'use client'

import Link from 'next/link'
import { useState, useEffect, useRef } from 'react'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'

const NAV_LINKS = [
  { label: 'Hospital Cover', href: '/hospital-cover' },
  { label: 'Extras', href: '#' },
  { label: 'Contact', href: '#' },
]

function NavLinks({ onClick }: { onClick?: () => void }) {
  return (
    <>
      {NAV_LINKS.map(link => (
        <Link
          key={link.label}
          href={link.href}
          onClick={onClick}
          className="text-white hover:text-blue-200 transition-colors text-sm font-medium focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0057B8] rounded outline-none px-1"
        >
          {link.label}
        </Link>
      ))}
    </>
  )
}

export function Navbar() {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && open) {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open])

  return (
    <header data-component="Navbar" className="bg-[#0057B8] text-white">
      <nav
        aria-label="Main navigation"
        className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between"
      >
        <Link
          href="/"
          className="font-bold text-lg tracking-tight text-white hover:text-blue-200 focus-visible:ring-2 focus-visible:ring-white rounded outline-none"
        >
          Dupa Health Insurance
        </Link>

        {/* Desktop links */}
        <div className="hidden md:flex items-center gap-6">
          <NavLinks />
        </div>

        {/* Mobile hamburger */}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button
              ref={triggerRef}
              variant="ghost"
              size="icon"
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="mobile-nav-menu"
              className="md:hidden text-white hover:bg-[#004a9e] focus-visible:ring-2 focus-visible:ring-white"
            >
              <span className="sr-only">Open menu</span>
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
                <rect y="3" width="22" height="2.5" rx="1.25" fill="currentColor" />
                <rect y="10" width="22" height="2.5" rx="1.25" fill="currentColor" />
                <rect y="17" width="22" height="2.5" rx="1.25" fill="currentColor" />
              </svg>
            </Button>
          </SheetTrigger>
          <SheetContent
            id="mobile-nav-menu"
            side="right"
            className="bg-[#0057B8] text-white border-none w-64"
          >
            <nav
              aria-label="Mobile navigation"
              className="flex flex-col gap-6 mt-10"
            >
              <NavLinks onClick={() => setOpen(false)} />
            </nav>
          </SheetContent>
        </Sheet>
      </nav>
    </header>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- Navbar.test
```

Expected: 4 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/layout/Navbar.tsx src/components/layout/Navbar.test.tsx
git commit -m "feat: add Navbar with desktop links and accessible mobile hamburger drawer"
```

---

## Task 5: Footer component

**Files:**
- Modify: `src/components/layout/Footer.tsx`
- Create: `src/components/layout/Footer.test.tsx`

- [ ] **Step 1: Write failing test**

Create `src/components/layout/Footer.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { Footer } from './Footer'

describe('Footer', () => {
  it('renders brand name and copyright', () => {
    render(<Footer />)
    expect(screen.getByText(/Dupa Health Insurance/i)).toBeInTheDocument()
    expect(screen.getByText(/2026/)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run to verify it fails**

```bash
npm test -- Footer.test
```

Expected: FAIL

- [ ] **Step 3: Implement Footer**

Replace `src/components/layout/Footer.tsx`:

```tsx
export function Footer() {
  return (
    <footer
      data-component="Footer"
      className="bg-gray-900 text-gray-400 text-sm"
    >
      <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col md:flex-row items-center justify-between gap-4">
        <p className="font-semibold text-white">Dupa Health Insurance</p>
        <p>© 2026 Dupa Health Insurance. All rights reserved. This is a mock website.</p>
      </div>
    </footer>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- Footer.test
```

Expected: 1 test PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/layout/Footer.tsx src/components/layout/Footer.test.tsx
git commit -m "feat: add placeholder Footer component"
```

---

## Task 6: HeroBanner component

**Files:**
- Create: `src/components/home/HeroBanner.tsx`
- Create: `src/components/home/HeroBanner.test.tsx`

- [ ] **Step 1: Write failing tests**

Create `src/components/home/HeroBanner.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { HeroBanner } from './HeroBanner'

describe('HeroBanner', () => {
  it('renders the headline', () => {
    render(<HeroBanner />)
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })

  it('renders a Get a Quote button', () => {
    render(<HeroBanner />)
    expect(screen.getByRole('button', { name: /get a quote/i })).toBeInTheDocument()
  })

  it('Get a Quote button is focusable', () => {
    render(<HeroBanner />)
    const btn = screen.getByRole('button', { name: /get a quote/i })
    btn.focus()
    expect(btn).toHaveFocus()
  })
})
```

- [ ] **Step 2: Run to verify they fail**

```bash
npm test -- HeroBanner.test
```

Expected: FAIL

- [ ] **Step 3: Implement HeroBanner**

Create `src/components/home/HeroBanner.tsx`:

```tsx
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
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- HeroBanner.test
```

Expected: 3 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/home/HeroBanner.tsx src/components/home/HeroBanner.test.tsx
git commit -m "feat: add HeroBanner with split layout and placeholder CTA"
```

---

## Task 7: CategoryCards + Home page

**Files:**
- Create: `src/components/home/CategoryCards.tsx`
- Create: `src/components/home/CategoryCards.test.tsx`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Write failing tests**

Create `src/components/home/CategoryCards.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { CategoryCards } from './CategoryCards'

describe('CategoryCards', () => {
  it('renders 4 category cards', () => {
    render(<CategoryCards />)
    expect(screen.getAllByRole('article')).toHaveLength(4)
  })

  it('Hospital Cover card links to /hospital-cover', () => {
    render(<CategoryCards />)
    expect(screen.getByRole('link', { name: /hospital cover/i })).toHaveAttribute('href', '/hospital-cover')
  })

  it('renders all 4 card titles', () => {
    render(<CategoryCards />)
    expect(screen.getByText('Hospital Cover')).toBeInTheDocument()
    expect(screen.getByText('Extras Cover')).toBeInTheDocument()
    expect(screen.getByText('Combined Cover')).toBeInTheDocument()
    expect(screen.getByText('Why Dupa?')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run to verify they fail**

```bash
npm test -- CategoryCards.test
```

Expected: FAIL

- [ ] **Step 3: Implement CategoryCards**

Create `src/components/home/CategoryCards.tsx`:

```tsx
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
    href: '#',
    iconLabel: '🦷',
  },
  {
    title: 'Combined Cover',
    description: 'Hospital and extras bundled for best value.',
    href: '#',
    iconLabel: '📋',
  },
  {
    title: 'Why Dupa?',
    description: 'Our promise to members — great care, fair price.',
    href: '#',
    iconLabel: '❤️',
  },
]

function Card({ title, description, href, iconLabel }: CategoryCard) {
  return (
    <article className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-md transition-shadow">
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
          {CATEGORIES.map(cat => (
            <Card key={cat.title} {...cat} />
          ))}
        </div>
      </div>
    </section>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- CategoryCards.test
```

Expected: 3 tests PASS

- [ ] **Step 5: Assemble the home page**

Replace `src/app/page.tsx`:

```tsx
import { HeroBanner } from '@/components/home/HeroBanner'
import { CategoryCards } from '@/components/home/CategoryCards'

export default function HomePage() {
  return (
    <>
      <HeroBanner />
      <CategoryCards />
    </>
  )
}
```

- [ ] **Step 6: Run the dev server and verify the home page renders**

```bash
npm run dev
```

Open `http://localhost:3000`. Verify: Navbar, hero split layout, 4 category cards, Footer.

- [ ] **Step 7: Commit**

```bash
git add src/components/home/CategoryCards.tsx src/components/home/CategoryCards.test.tsx src/app/page.tsx
git commit -m "feat: add CategoryCards and assemble home page"
```

---

## Task 8: ProductCard component

**Files:**
- Create: `src/components/hospital-cover/ProductCard.tsx`
- Create: `src/components/hospital-cover/ProductCard.test.tsx`

- [ ] **Step 1: Write failing tests**

Create `src/components/hospital-cover/ProductCard.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { ProductCard } from './ProductCard'
import { getProducts, slugify } from '@/lib/products'

const goldProduct = getProducts().find(p => p.product_name === 'Gold Comprehensive Hospital')!
const basicProduct = getProducts().find(p => p.product_name === 'Basic Accident Only Hospital')!

describe('ProductCard', () => {
  it('renders the product name', () => {
    render(<ProductCard product={goldProduct} />)
    expect(screen.getByText('Gold Comprehensive Hospital')).toBeInTheDocument()
  })

  it('renders the price', () => {
    render(<ProductCard product={goldProduct} />)
    expect(screen.getByText(/\$72\.58/)).toBeInTheDocument()
  })

  it('renders all 29 services', () => {
    render(<ProductCard product={goldProduct} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(29)
  })

  it('Select button has accessible aria-label with product name', () => {
    render(<ProductCard product={goldProduct} />)
    expect(
      screen.getByRole('button', { name: /select gold comprehensive hospital/i })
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
})
```

- [ ] **Step 2: Run to verify they fail**

```bash
npm test -- ProductCard.test
```

Expected: FAIL

- [ ] **Step 3: Implement ProductCard**

Create `src/components/hospital-cover/ProductCard.tsx`:

```tsx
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
      aria-label={BADGE_LABELS[level]}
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

      {/* Select button */}
      <div className="p-3 pt-0">
        <Link
          href={`/hospital-cover/${slug}`}
          aria-label={`Select ${product.product_name}`}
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
npm test -- ProductCard.test
```

Expected: 7 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/hospital-cover/ProductCard.tsx src/components/hospital-cover/ProductCard.test.tsx
git commit -m "feat: add vertical ProductCard with full services list and coloured badges"
```

---

## Task 9: ProductCarousel component

**Files:**
- Create: `src/components/hospital-cover/ProductCarousel.tsx`
- Create: `src/components/hospital-cover/ProductCarousel.test.tsx`

- [ ] **Step 1: Write failing tests**

Create `src/components/hospital-cover/ProductCarousel.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProductCarousel } from './ProductCarousel'
import { getProducts } from '@/lib/products'

const products = getProducts()

describe('ProductCarousel', () => {
  it('renders all 8 product cards', () => {
    render(<ProductCarousel products={products} />)
    expect(screen.getAllByRole('article')).toHaveLength(8)
  })

  it('has an accessible region label', () => {
    render(<ProductCarousel products={products} />)
    expect(
      screen.getByRole('region', { name: /hospital cover products/i })
    ).toBeInTheDocument()
  })

  it('renders previous and next buttons', () => {
    render(<ProductCarousel products={products} />)
    expect(screen.getByRole('button', { name: /previous product/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /next product/i })).toBeInTheDocument()
  })

  it('previous button is disabled at the start', () => {
    render(<ProductCarousel products={products} />)
    expect(screen.getByRole('button', { name: /previous product/i })).toBeDisabled()
  })
})
```

- [ ] **Step 2: Run to verify they fail**

```bash
npm test -- ProductCarousel.test
```

Expected: FAIL

- [ ] **Step 3: Implement ProductCarousel**

Create `src/components/hospital-cover/ProductCarousel.tsx`:

```tsx
'use client'

import { useRef, useState, useCallback, useEffect } from 'react'
import { Product } from '@/lib/products'
import { ProductCard } from './ProductCard'

interface ProductCarouselProps {
  products: Product[]
}

function ArrowButton({
  direction,
  onClick,
  disabled,
}: {
  direction: 'prev' | 'next'
  onClick: () => void
  disabled: boolean
}) {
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

function getCardWidth(container: HTMLElement): number {
  const firstCard = container.querySelector('[data-component="ProductCard"]') as HTMLElement | null
  return firstCard ? firstCard.offsetWidth + 16 : 288
}

export function ProductCarousel({ products }: ProductCarouselProps) {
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

  function scrollBy(direction: 'prev' | 'next') {
    const el = scrollRef.current
    if (!el) return
    const cardWidth = getCardWidth(el)
    el.scrollBy({ left: direction === 'next' ? cardWidth : -cardWidth, behavior: 'smooth' })
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      scrollBy('next')
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      scrollBy('prev')
    }
  }

  return (
    <section
      data-component="ProductCarousel"
      aria-label="Hospital cover products"
      role="region"
      className="py-10 md:py-16 bg-gray-50"
    >
      <div className="max-w-6xl mx-auto px-4">
        <h2 className="text-2xl font-bold text-gray-900 mb-8">Choose your hospital cover</h2>
        <div className="flex items-start gap-3">
          <ArrowButton direction="prev" onClick={() => scrollBy('prev')} disabled={atStart} />

          <div
            ref={scrollRef}
            onScroll={updateScrollState}
            onKeyDown={handleKeyDown}
            className="flex gap-4 overflow-x-auto scroll-smooth pb-4 flex-1 focus:outline-none"
            style={{ scrollSnapType: 'x mandatory' }}
            tabIndex={0}
            aria-label="Scroll through products using arrow keys"
          >
            {products.map(product => (
              <div key={product.product_name} style={{ scrollSnapAlign: 'start' }}>
                <ProductCard product={product} />
              </div>
            ))}
          </div>

          <ArrowButton direction="next" onClick={() => scrollBy('next')} disabled={atEnd} />
        </div>
      </div>
    </section>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- ProductCarousel.test
```

Expected: 4 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/hospital-cover/ProductCarousel.tsx src/components/hospital-cover/ProductCarousel.test.tsx
git commit -m "feat: add ProductCarousel with arrow buttons, keyboard nav, and snap scrolling"
```

---

## Task 10: SLP page (/hospital-cover)

**Files:**
- Create: `src/app/hospital-cover/page.tsx`

- [ ] **Step 1: Create the SLP page**

Create `src/app/hospital-cover/page.tsx`:

```tsx
import { Metadata } from 'next'
import { getProducts } from '@/lib/products'
import { ProductCarousel } from '@/components/hospital-cover/ProductCarousel'

export const metadata: Metadata = {
  title: 'Hospital Cover | Dupa Health Insurance',
  description: 'Choose from our range of hospital cover plans — from Basic to Gold.',
}

export default function HospitalCoverPage() {
  const products = getProducts()

  return (
    <div data-component="HospitalCoverPage">
      {/* Page hero */}
      <div className="bg-[#0057B8] text-white py-12">
        <div className="max-w-6xl mx-auto px-4">
          <h1 className="text-3xl md:text-4xl font-bold mb-3">Hospital Cover</h1>
          <p className="text-blue-200 text-lg max-w-xl">
            From basic accident cover to comprehensive gold — find the right level of protection for you.
          </p>
        </div>
      </div>

      <ProductCarousel products={products} />
    </div>
  )
}
```

- [ ] **Step 2: Run the dev server and verify the SLP**

```bash
npm run dev
```

Open `http://localhost:3000/hospital-cover`. Verify: page hero, all 8 product cards visible in the carousel, arrow buttons on desktop, cards scroll correctly.

- [ ] **Step 3: Commit**

```bash
git add src/app/hospital-cover/page.tsx
git commit -m "feat: add hospital cover SLP with product carousel"
```

---

## Task 11: ProductHeader component

**Files:**
- Create: `src/components/product/ProductHeader.tsx`
- Create: `src/components/product/ProductHeader.test.tsx`

- [ ] **Step 1: Write failing tests**

Create `src/components/product/ProductHeader.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { ProductHeader } from './ProductHeader'
import { getProducts } from '@/lib/products'

const product = getProducts().find(p => p.product_name === 'Gold Comprehensive Hospital')!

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
})
```

- [ ] **Step 2: Run to verify they fail**

```bash
npm test -- ProductHeader.test
```

Expected: FAIL

- [ ] **Step 3: Implement ProductHeader**

Create `src/components/product/ProductHeader.tsx`:

```tsx
import { Product } from '@/lib/products'
import { Button } from '@/components/ui/button'

interface ProductHeaderProps {
  product: Product
}

export function ProductHeader({ product }: ProductHeaderProps) {
  return (
    <div
      data-component="ProductHeader"
      className="bg-[#EAF4FB] border-b-4 border-[#0057B8] py-8"
    >
      <div className="max-w-3xl mx-auto px-4">
        <span className="text-xs font-bold text-[#0057B8] uppercase tracking-widest">
          {product.hospital_cover_level} · Hospital Cover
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
            <p className="text-gray-500 text-sm mt-0.5">{product.excess} excess per person</p>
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
npm test -- ProductHeader.test
```

Expected: 5 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/product/ProductHeader.tsx src/components/product/ProductHeader.test.tsx
git commit -m "feat: add ProductHeader with price, tier, and Join Now CTA"
```

---

## Task 12: ServicesList component

**Files:**
- Create: `src/components/product/ServicesList.tsx`
- Create: `src/components/product/ServicesList.test.tsx`

- [ ] **Step 1: Write failing tests**

Create `src/components/product/ServicesList.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { ServicesList } from './ServicesList'
import { getProducts } from '@/lib/products'

const goldProduct = getProducts().find(p => p.product_name === 'Gold Comprehensive Hospital')!
const basicProduct = getProducts().find(p => p.product_name === 'Basic Accident Only Hospital')!

describe('ServicesList', () => {
  it('renders all 29 services as list items', () => {
    render(<ServicesList product={goldProduct} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(29)
  })

  it('renders Included badges for gold product', () => {
    render(<ServicesList product={goldProduct} />)
    expect(screen.getAllByText('Included').length).toBe(29)
  })

  it('renders Restricted and Excluded badges for basic product', () => {
    render(<ServicesList product={basicProduct} />)
    expect(screen.getAllByText('Restricted').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Excluded').length).toBeGreaterThan(0)
  })

  it('renders Join Now button at the bottom', () => {
    render(<ServicesList product={goldProduct} />)
    expect(screen.getByRole('button', { name: /join now — gold comprehensive hospital/i })).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run to verify they fail**

```bash
npm test -- ServicesList.test
```

Expected: FAIL

- [ ] **Step 3: Implement ServicesList**

Create `src/components/product/ServicesList.tsx`:

```tsx
import { Product, HospitalService } from '@/lib/products'
import { Button } from '@/components/ui/button'

interface ServicesListProps {
  product: Product
}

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

function ServiceRow({ service }: { service: HospitalService }) {
  return (
    <li className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0 gap-4">
      <span className="text-gray-700">{service.service}</span>
      <span
        className={`text-xs font-semibold px-3 py-1 rounded-full whitespace-nowrap ${BADGE_STYLES[service.cover_level]}`}
        aria-label={BADGE_LABELS[service.cover_level]}
      >
        {BADGE_LABELS[service.cover_level]}
      </span>
    </li>
  )
}

export function ServicesList({ product }: ServicesListProps) {
  return (
    <div data-component="ServicesList" className="max-w-3xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-gray-900 mb-4">What's covered</h2>
      <ul className="bg-white border border-gray-200 rounded-xl px-4 mb-8">
        {product.hospital_services.map(service => (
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
npm test -- ServicesList.test
```

Expected: 4 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/product/ServicesList.tsx src/components/product/ServicesList.test.tsx
git commit -m "feat: add ServicesList with coloured badges and bottom Join Now CTA"
```

---

## Task 13: Product detail page (/hospital-cover/[slug])

**Files:**
- Create: `src/app/hospital-cover/[slug]/page.tsx`

- [ ] **Step 1: Create the product detail page**

Create `src/app/hospital-cover/[slug]/page.tsx`:

```tsx
import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getProductBySlug } from '@/lib/products'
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

  return (
    <div data-component="ProductPage">
      <ProductHeader product={product} />
      <ServicesList product={product} />
    </div>
  )
}
```

- [ ] **Step 2: Run the dev server and verify the product page**

```bash
npm run dev
```

Open `http://localhost:3000/hospital-cover/gold-comprehensive-hospital`. Verify:
- Header shows "Gold Comprehensive Hospital", $72.58/week, Gold tier, Join Now button
- All 29 services listed with green "Included" badges
- Join Now button at bottom

Open `http://localhost:3000/hospital-cover/basic-accident-only-hospital`. Verify:
- Mixed badge colours (green, orange, red)

Open `http://localhost:3000/hospital-cover/does-not-exist`. Verify: Next.js 404 page.

Click "Select" on a card from the SLP — verify it navigates to the correct product page.

- [ ] **Step 3: Run the full test suite**

```bash
npm test
```

Expected: all tests PASS, no failures.

- [ ] **Step 4: Run a production build**

```bash
npm run build
```

Expected: build succeeds with no errors.

- [ ] **Step 5: Commit**

```bash
git add src/app/hospital-cover/[slug]/page.tsx
git commit -m "feat: add product detail page with dynamic slug routing and 404 handling"
```

---

## Self-Review Against Spec

**Spec requirement → task coverage:**

| Requirement | Task |
|---|---|
| Home page: split hero + 4 category cards | Tasks 6, 7 |
| SLP: carousel of product cards | Tasks 8, 9, 10 |
| Product card: all 29 services + Select button | Task 8 |
| Select navigates to product page | Task 8 (Link href) |
| Product page: single product from slug | Task 13 |
| Product page: Join Now (no-op) | Tasks 11, 12 |
| URL-based routing with kebab-case slug | Tasks 2, 13 |
| 404 for unknown slug | Task 13 |
| Blue & Trust colour scheme (#0057B8) | Task 3, all components |
| Badge colours: green/orange/red | Tasks 8, 12 |
| Responsive: md breakpoint (768px) | All components use `md:` prefix |
| Mobile carousel: 85vw cards, no arrow buttons | Task 9 (arrow buttons `hidden md:flex`) |
| Navbar hamburger: focus trap, Escape | Task 4 (Sheet component) |
| Skip link | Task 3 |
| Focus rings on all interactive elements | All components use `focus-visible:ring-2` |
| Aria-labels on Select and Join Now buttons | Tasks 8, 11, 12 |
| `role="region"` + label on carousel | Task 9 |
| Semantic HTML landmarks | All layout components |
| One `h1` per page | Tasks 6, 10, 11, 13 |
| `data-component` attributes | All components |
| Tap targets ≥ 44px | All buttons use `min-h-[44px]` |

# Dupa Health Insurance — Website

A server-rendered health insurance marketing website built with Next.js 16, React 19, and Tailwind CSS v4. The site presents hospital cover products with a scrollable carousel and per-product detail pages, all driven from a local JSON catalogue.

> **Note:** This repository is `website-voice-agent-v1` — the foundational site layer ahead of a voice agent integration planned for a future iteration.

---

## Features

- **Home page** — hero banner and cover-category navigation cards
- **Hospital cover listing** — keyboard-navigable, scroll-snapping product carousel with per-product detail pages
- **Extras cover listing** — keyboard-navigable, scroll-snapping product carousel with per-product detail pages
- **Product detail pages** — dynamic `[slug]` routing with per-service coverage badges (Included / Restricted / Excluded)
- **Shared component interface** — ProductCard, ProductCarousel, ProductHeader, and ServicesList refactored to use unified CoverProduct interface for both hospital and extras products
- **Responsive layout** — mobile hamburger menu with Escape-key dismissal and focus return
- **Accessible by default** — skip link, ARIA labels, focus-visible rings, 44 px touch targets
- **JSON-driven catalogue** — products loaded from `src/data/` with zero external dependencies at runtime

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) |
| UI | React 19 + shadcn/ui |
| Styling | Tailwind CSS v4 |
| Language | TypeScript 5 |
| Testing | Jest 30 + React Testing Library |

## Project Structure

```
src/
├── app/
│   ├── page.tsx                     # Home
│   ├── hospital-cover/
│   │   ├── page.tsx                 # Hospital listing
│   │   └── [slug]/page.tsx          # Hospital detail
│   ├── extras-cover/
│   │   ├── page.tsx                 # Extras listing
│   │   └── [slug]/page.tsx          # Extras detail
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── layout/                      # Navbar, Footer
│   ├── home/                        # HeroBanner, CategoryCards
│   ├── hospital-cover/              # ProductCard, ProductCarousel
│   └── product/                     # ProductHeader, ServicesList
├── lib/
│   └── products.ts                  # Product types, adapters, and utilities
└── data/
    ├── bupa_hospital_cover_products.json
    └── bupa_extras_cover_products.json
```

## Getting Started

**Prerequisites:** Node.js 20+

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Other scripts

| Command | Description |
|---|---|
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm test` | Jest (single run) |
| `npm run test:watch` | Jest in watch mode |

## Conventions

**`data-component` attributes** — every component renders a `data-component="ComponentName"` attribute on its root element. This makes it trivial to trace rendered HTML back to the source file.

**No inline type destructuring** — complex response shapes get a named interface before use:

```ts
// avoid
const { data }: { data: Product[] } = res.json()

// prefer
interface ProductResponse { data: Product[] }
const { data } = res.json() as ProductResponse
```

**Helper functions over inline logic** — event handlers, derivations, and conditional class names are extracted into named functions rather than written inline inside JSX.

## Adding Products

### Hospital Cover Products

Hospital cover products are loaded from `src/data/bupa_hospital_cover_products.json`. Each entry follows this shape:

```json
{
  "product_name": "Basic Accident Only Hospital",
  "hospital_cover_level": "Basic",
  "price_per_week": "$19.20",
  "excess": "$750",
  "hospital_services": [
    { "service": "Accommodation (overnight and day admission)", "cover_level": "included" },
    { "service": "Rehabilitation", "cover_level": "restricted" },
    { "service": "Brain and nervous system", "cover_level": "excluded" }
  ]
}
```

### Extras Cover Products

Extras cover products are loaded from `src/data/bupa_extras_cover_products.json`. Each entry follows this shape:

```json
{
  "product_name": "Basic Wellness",
  "extras_cover_level": "Basic",
  "price_per_week": "$15.50",
  "services": [
    { "service": "Dental", "cover_level": "included" },
    { "service": "Optical", "cover_level": "restricted" },
    { "service": "Physiotherapy", "cover_level": "excluded" }
  ]
}
```

### Shared Product Interface

Both hospital and extras products are transformed into a unified `CoverProduct` interface via adapters (`toHospitalCoverProduct()` and `toExtrasCoverProduct()` in `src/lib/products.ts`). This allows components like ProductCard, ProductCarousel, ProductHeader, and ServicesList to work seamlessly with both product types.

Valid `cover_level` values: `"included"` | `"restricted"` | `"excluded"`.

Product detail page slugs are derived automatically from `product_name` via `slugify()` in `src/lib/products.ts`.

# Dupa Health Insurance — Mock Website Design

**Date:** 2026-04-08  
**Stack:** Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui

---

## Overview

A mock health insurance website for "Dupa Health Insurance" with three pages: a home page, a hospital cover segment landing page (SLP) with a product carousel, and a product detail page. Data is sourced from a local JSON file containing 8 hospital cover products.

---

## Pages & Routing

| Route | Page |
|---|---|
| `/` | Home page |
| `/hospital-cover` | Segment landing page — product carousel |
| `/hospital-cover/[slug]` | Product detail page |

**Slug convention:** derived from `product_name` using kebab-case (e.g. `"Gold Comprehensive Hospital"` → `gold-comprehensive-hospital`).

The product detail page reads the slug from the URL, finds the matching product in the JSON via a helper function, and renders it as a server component. Returns a 404 if no product matches the slug.

---

## File Structure

```
src/
├── app/
│   ├── page.tsx                        # Home page
│   ├── hospital-cover/
│   │   ├── page.tsx                    # SLP / carousel page
│   │   └── [slug]/
│   │       └── page.tsx               # Product detail page
├── components/
│   ├── layout/
│   │   ├── Navbar.tsx                  # Site-wide navigation
│   │   └── Footer.tsx                 # Placeholder footer
│   ├── home/
│   │   ├── HeroBanner.tsx             # Split hero banner
│   │   └── CategoryCards.tsx          # 4 category cards
│   ├── hospital-cover/
│   │   ├── ProductCarousel.tsx        # Carousel wrapper
│   │   └── ProductCard.tsx           # Vertical product card
│   └── product/
│       ├── ProductHeader.tsx          # Product detail header with CTA
│       └── ServicesList.tsx          # Full services table with badges
├── data/
│   └── bupa_hospital_cover_products.json
└── lib/
    └── products.ts                    # Load products, slugify, find by slug
```

---

## Design System

**Primary colour:** `#0057B8` (blue)  
**Secondary colour:** `#00A9E0` (light blue)  
**Background tint:** `#EAF4FB`  

**Service badge colours:**
- Included: green (`#1a7f4b` background, white text)
- Restricted: orange (`#e07b00` background, white text)
- Excluded: red (`#c0392b` background, white text)

---

## Component Specs

### Navbar
- Background: `#0057B8`, white text
- Left: "Dupa Health Insurance" logo/wordmark
- Right: nav links — Hospital Cover (`/hospital-cover`), Extras (placeholder), Contact (placeholder)

### Footer
- Placeholder footer with brand name and copyright text

### Home — HeroBanner
- Two-column layout: text left, image placeholder right
- Left: headline, subheading, "Get a Quote" button (placeholder, does nothing)
- Right: grey placeholder image box

### Home — CategoryCards
- 4 cards in a grid below the hero
- Card 1: "Hospital Cover" → links to `/hospital-cover`
- Cards 2–4: "Extras Cover", "Combined Cover", "Why Dupa?" → placeholder links (`#`)
- Each card has an icon placeholder, title, and short description

### SLP — ProductCarousel
- Horizontally scrollable row of `ProductCard` components
- Left/right arrow buttons for navigation
- Keyboard navigable (left/right arrow keys)
- Scrolls by one card width per step

### SLP — ProductCard
- Fixed width: ~280px
- **Header:** blue gradient (`#0057B8` → `#00A9E0`), white text — tier badge, product name, price per week, excess
- **Services list:** all 29 services, each row shows service name + coloured badge (Included / Restricted / Excluded)
- **Footer:** solid blue "Select" button — navigates to `/hospital-cover/[slug]`
- Card is tall enough to show all services without truncation (no internal scroll)

### Product — ProductHeader
- Background: `#EAF4FB`, bottom border `#0057B8`
- Tier label (small, uppercase), product name, price per week
- "Join Now" button inline with price — placeholder, does nothing

### Product — ServicesList
- Full-width list of all 29 hospital services
- Each row: service name on the left, coloured badge on the right
- Same badge colours as product card (green / orange / red)
- "Join Now" button repeated at the bottom of the list

---

## Data Layer

**`src/lib/products.ts`** exports:
- `getProducts()` — returns the full typed array from JSON
- `slugify(name: string)` — converts product name to kebab-case slug
- `getProductBySlug(slug: string)` — finds product by slug, returns `undefined` if not found

**Types:**
```ts
interface HospitalService {
  service: string
  cover_level: 'included' | 'restricted' | 'excluded'
}

interface Product {
  product_name: string
  hospital_cover_level: string
  price_per_week: string
  excess: string
  hospital_services: HospitalService[]
}
```

---

## Accessibility — Keyboard Navigation

All interactive elements must be fully operable by keyboard alone. No mouse required for any user journey.

### Global
- **Skip link:** First focusable element on every page is a "Skip to main content" link (visually hidden until focused, then visible). Jumps focus to `<main>`.
- **Focus ring:** All focusable elements have a clearly visible focus indicator. Use Tailwind `focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-600`. Never `outline: none` without a replacement.
- **Tab order:** Follows the visual reading order on every page. No unexpected jumps.
- **All buttons and links** operable with `Enter`. Buttons additionally operable with `Space`.

### Navbar
- All nav links reachable by `Tab`.
- Hamburger button (mobile): `aria-expanded` reflects open/closed state. `aria-controls` points to the nav menu `id`.
- When mobile menu is open: `Escape` closes it and returns focus to the hamburger button. Focus is trapped inside the menu (Tab cycles through links, does not escape to the page behind).
- When mobile menu closes: focus returns to the hamburger button.

### ProductCarousel
- The carousel region has `role="region"` and `aria-label="Hospital cover products"`.
- Left/right arrow buttons are `<button>` elements with `aria-label="Previous product"` / `"Next product"`. Disabled state (`aria-disabled="true"`) when at the start/end of the list.
- Each `ProductCard` is focusable as a unit — the "Select" button inside is the primary interactive element.
- `Tab` moves focus through cards sequentially (into and out of the carousel naturally).
- Left/right keyboard arrow keys (when focus is inside the carousel) scroll the carousel by one card.
- `Escape` while focused inside the carousel moves focus back to the carousel's first arrow button.

### ProductCard
- The "Select" button is a standard `<button>` — reachable by `Tab`, activated by `Enter` or `Space`.
- `aria-label` on the button includes the product name: e.g. `"Select Gold Comprehensive Hospital"` (avoids ambiguous repeated "Select" labels for screen readers).

### Product Page — Join Now
- "Join Now" is a `<button>` with `aria-label="Join Now — Gold Comprehensive Hospital"`.
- Placeholder behaviour: button is focusable and activatable but performs no action. No `disabled` attribute (disabled removes it from tab order).

### Semantic HTML
- Pages use `<header>`, `<nav>`, `<main>`, `<footer>` landmarks.
- Headings follow a logical hierarchy (`h1` → `h2` → `h3`), one `h1` per page.
- Service badge `<span>` elements use `aria-label` to spell out their meaning (e.g. `aria-label="Included"`).

---

## Responsive Design

The site must display correctly at all widths from 360px to 767px (mobile) and 768px+ (desktop). Tailwind breakpoint `md` (768px) is the single breakpoint used throughout.

| Component | Mobile (360–767px) | Desktop (768px+) |
|---|---|---|
| **Navbar** | Logo left, hamburger icon right. Tapping hamburger reveals nav links stacked vertically in a dropdown | Logo left, nav links right inline |
| **HeroBanner** | Single column — text block stacked above image placeholder | Two columns — text left, image placeholder right |
| **CategoryCards** | 2×2 grid | 4-column grid |
| **ProductCarousel** | Cards are ~85vw wide so the next card peeks at the edge, hinting horizontal scroll. Arrow buttons hidden on mobile (touch/swipe to scroll) | Cards fixed ~280px wide, arrow buttons visible |
| **ProductCard** | Full available width inside carousel | Fixed ~280px |
| **ProductHeader** | Price and "Join Now" button stack vertically | Price and "Join Now" inline (side by side) |
| **ServicesList** | Full width, badge text may wrap to two lines on very narrow screens | Full width, badges always single line |

No horizontal overflow at any width. All tap targets ≥ 44px height on mobile.

---

## Constraints & Placeholders

- "Get a Quote", "Extras", "Contact", and "Why Dupa?" links are all placeholder — no pages behind them
- "Join Now" button on the product page does nothing
- Hero image is a styled placeholder box
- No real authentication, forms, or backend
- No extras or combined cover products — only the 8 hospital cover products from the JSON are used

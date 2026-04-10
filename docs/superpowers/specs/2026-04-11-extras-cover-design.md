# Extras Cover Page — Design Spec

**Date:** 2026-04-11  
**Status:** Approved

---

## Overview

Add an extras cover product listing and detail page at `/extras-cover`, mirroring the existing `/hospital-cover` flow. Components are generalised so both cover types share the same UI without duplication.

---

## Data & Types (`src/lib/products.ts`)

### New types

```ts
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
```

### Shared display interface

```ts
export interface CoverService {
  service: string
  cover_level: 'included' | 'restricted' | 'excluded'
}

export interface CoverProduct {
  product_name: string
  cover_level_label: string   // e.g. "Basic Hospital" | "Low Extras"
  price_per_week: string
  excess?: string             // hospital only; undefined for extras
  services: CoverService[]
  cover_type: 'hospital' | 'extras'
}
```

### New functions

- `toHospitalCoverProduct(p: Product): CoverProduct` — maps existing `Product` to shared interface
- `toExtrasCoverProduct(p: ExtrasProduct): CoverProduct` — maps `ExtrasProduct` to shared interface
- `getExtrasProducts(): ExtrasProduct[]` — loads `bupa_extras_cover_products.json`
- `getExtrasProductBySlug(slug: string): ExtrasProduct | undefined` — slug lookup via existing `slugify`

Existing `getProducts()` and `getProductBySlug()` remain unchanged.

---

## Component Changes

All 4 shared components switch from hospital-specific types to `CoverProduct` / `CoverService`.

### `ProductCard` (`src/components/hospital-cover/ProductCard.tsx`)

- Props: `Product` → `CoverProduct`
- `hospital_cover_level` → `cover_level_label`
- `hospital_services` → `services`
- Excess line: rendered only when `product.excess` is present
- Link href: `/${product.cover_type}-cover/${slug}` — routes correctly for both cover types

### `ProductCarousel` (`src/components/hospital-cover/ProductCarousel.tsx`)

- Props: `Product[]` → `CoverProduct[]`
- `ariaLabel` prop added (e.g. `"Hospital cover products"` / `"Extras cover products"`)
- `heading` prop added (e.g. `"Choose your hospital cover"` / `"Choose your extras cover"`)

### `ProductHeader` (`src/components/product/ProductHeader.tsx`)

- Props: `Product` → `CoverProduct`
- `hospital_cover_level` → `cover_level_label`
- Category label: `Hospital Cover` or `Extras Cover` derived from `cover_type`
- Excess line: conditionally rendered when `excess` is present

### `ServicesList` (`src/components/product/ServicesList.tsx`)

- Props: `Product` → `CoverProduct`
- `hospital_services` → `services`
- Badge map retains `restricted` entry; it simply never fires for extras data

No components are moved. The `hospital-cover/` folder continues to house `ProductCard` and `ProductCarousel`.

---

## New Pages

### `src/app/extras-cover/page.tsx`

- Calls `getExtrasProducts()` then `toExtrasCoverProduct()` for each product
- Passes `CoverProduct[]` to `ProductCarousel` with extras-specific `ariaLabel` and `heading`
- Hero banner text scoped to extras context

### `src/app/extras-cover/[slug]/page.tsx`

- Calls `getExtrasProductBySlug(slug)` then `toExtrasCoverProduct()`
- `generateMetadata` description uses `cover_level_label` (no excess)
- Passes `CoverProduct` to `ProductHeader` and `ServicesList`

---

## Updated Pages

### `src/app/hospital-cover/page.tsx`

- Calls `toHospitalCoverProduct()` on each product before passing to `ProductCarousel`

### `src/app/hospital-cover/[slug]/page.tsx`

- Calls `toHospitalCoverProduct()` on the resolved product before passing to `ProductHeader` and `ServicesList`

---

## Navigation Updates

### `src/components/layout/Navbar.tsx`

- `{ label: 'Extras', href: '/extras' }` → `{ label: 'Extras Cover', href: '/extras-cover' }`

### `src/components/home/CategoryCards.tsx`

- Extras card `href` updated from `/extras` to `/extras-cover`

---

## Out of Scope

- No new shared folder for components (no move of `ProductCard` / `ProductCarousel`)
- No changes to hospital-cover test files beyond what is needed to fix type errors
- No new extras-specific component variants

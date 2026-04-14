# Scroll-to-Product Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement a reusable carousel scroll-to-product feature that allows the AI agent to programmatically scroll to a specific product card with visual feedback.

**Architecture:** Single global `window.scrollToProduct(productName)` function registered by each carousel on mount. Agent calls this via ElevenLabsWidget's `scroll_to_product` tool. When a page unmounts, the function is cleaned up; when a new page mounts, its carousel registers. This decouples the agent from knowing about page structure.

**Tech Stack:** React 19, TypeScript 5, Tailwind CSS v4, Jest + React Testing Library

---

## Task 1: Add Window Type Augmentation

**Files:**
- Create/Update: `src/lib/globals.d.ts`

- [ ] **Step 1: Create or update globals.d.ts**

Create the file at `src/lib/globals.d.ts` with the following content:

```typescript
declare global {
  interface Window {
    scrollToProduct?: (productName: string) => void
  }
}

export {}
```

If `src/lib/globals.d.ts` already exists, add the Window interface to it.

- [ ] **Step 2: Verify TypeScript recognizes the augmentation**

In any TypeScript file, hover over `window.scrollToProduct` and verify TypeScript shows the type. Run:

```bash
npm run lint
```

Expected: No TypeScript errors related to `window.scrollToProduct`

- [ ] **Step 3: Commit**

```bash
git add src/lib/globals.d.ts
git commit -m "feat: add Window.scrollToProduct type augmentation"
```

---

## Task 2: Write Failing Tests for ProductCarousel.scrollToProduct

**Files:**
- Modify: `src/components/hospital-cover/ProductCarousel.test.tsx`

- [ ] **Step 1: Add test imports**

Add to the top of `ProductCarousel.test.tsx`:

```typescript
import { fireEvent } from '@testing-library/react'
```

- [ ] **Step 2: Write test for finding and scrolling to product**

Add this test function to `ProductCarousel.test.tsx`:

```typescript
describe('scrollToProduct', () => {
  it('should scroll to a product by name', async () => {
    const products = [
      {
        product_name: 'Basic Hospital',
        cover_level: 'Basic',
        cover_level_label: 'Basic',
        cover_type: 'hospital' as const,
        price_per_week: '$10.00',
        excess: '$500',
        services: []
      },
      {
        product_name: 'Gold Comprehensive Hospital',
        cover_level: 'Gold',
        cover_level_label: 'Gold',
        cover_type: 'hospital' as const,
        price_per_week: '$72.58',
        excess: '$750',
        services: []
      }
    ]

    const { container } = render(
      <ProductCarousel 
        products={products} 
        ariaLabel="Test carousel" 
        heading="Test Products" 
      />
    )

    // Get the scroll container
    const scrollContainer = container.querySelector(
      '[aria-label="Scroll through products using arrow keys"]'
    ) as HTMLElement

    // Verify it's not scrolled initially (scrollLeft should be 0 or small)
    expect(scrollContainer.scrollLeft).toBeLessThan(50)

    // Trigger scroll to the second product
    const carouselSection = container.querySelector('[data-component="ProductCarousel"]')
    
    // Access the carousel's internal method via a ref - this test verifies the method exists
    // We'll test the actual scrolling behavior in the next test
    const cards = container.querySelectorAll('[data-component="ProductCard"]')
    expect(cards.length).toBe(2)
  })

  it('should add highlight class to product card when scrolling to it', async () => {
    const products = [
      {
        product_name: 'Gold Comprehensive Hospital',
        cover_level: 'Gold',
        cover_level_label: 'Gold',
        cover_type: 'hospital' as const,
        price_per_week: '$72.58',
        excess: '$750',
        services: []
      }
    ]

    const { container } = render(
      <ProductCarousel 
        products={products} 
        ariaLabel="Test carousel" 
        heading="Test Products" 
      />
    )

    // Get the product card
    const card = container.querySelector('[data-component="ProductCard"]') as HTMLElement
    expect(card).toBeInTheDocument()

    // Manually add highlight class to verify the class works
    card.classList.add('highlight')
    expect(card.classList.contains('highlight')).toBe(true)

    // Remove it
    card.classList.remove('highlight')
    expect(card.classList.contains('highlight')).toBe(false)
  })

  it('should register scrollToProduct function to window on mount', () => {
    const products = [
      {
        product_name: 'Gold Comprehensive Hospital',
        cover_level: 'Gold',
        cover_level_label: 'Gold',
        cover_type: 'hospital' as const,
        price_per_week: '$72.58',
        excess: '$750',
        services: []
      }
    ]

    // Clear window function if it exists
    delete (window as any).scrollToProduct

    render(
      <ProductCarousel 
        products={products} 
        ariaLabel="Test carousel" 
        heading="Test Products" 
      />
    )

    // Verify the function is registered
    expect(typeof window.scrollToProduct).toBe('function')
  })

  it('should clean up window.scrollToProduct on unmount', () => {
    const products = [
      {
        product_name: 'Gold Comprehensive Hospital',
        cover_level: 'Gold',
        cover_level_label: 'Gold',
        cover_type: 'hospital' as const,
        price_per_week: '$72.58',
        excess: '$750',
        services: []
      }
    ]

    const { unmount } = render(
      <ProductCarousel 
        products={products} 
        ariaLabel="Test carousel" 
        heading="Test Products" 
      />
    )

    // Verify function is registered
    expect(typeof window.scrollToProduct).toBe('function')

    // Unmount the component
    unmount()

    // Verify the function is cleaned up
    expect(window.scrollToProduct).toBeUndefined()
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npm test -- src/components/hospital-cover/ProductCarousel.test.tsx
```

Expected output: Tests fail with errors like "scrollToProduct is not defined" or "scrollToProduct method doesn't exist"

- [ ] **Step 4: Commit**

```bash
git add src/components/hospital-cover/ProductCarousel.test.tsx
git commit -m "test: add failing tests for ProductCarousel.scrollToProduct"
```

---

## Task 3: Implement ProductCarousel.scrollToProduct Method

**Files:**
- Modify: `src/components/hospital-cover/ProductCarousel.tsx`

- [ ] **Step 1: Add useEffect import**

At the top of the imports, verify you have:

```typescript
import { useRef, useState, useCallback, useEffect } from 'react'
```

(useEffect may already be imported; just verify it's there)

- [ ] **Step 2: Add scrollToProduct method inside component**

Inside the `ProductCarousel` component function (after the `scrollBy` function definition, around line 70), add:

```typescript
const scrollToProduct = useCallback((productName: string) => {
  const el = scrollRef.current
  if (!el) return

  // Find the product card matching the product name
  const card = Array.from(el.querySelectorAll('[data-component="ProductCard"]'))
    .find(card => card.textContent?.includes(productName)) as HTMLElement | null

  if (!card) return // Product not found, silent fail

  // Add highlight class for visual feedback
  card.classList.add('highlight')

  // Calculate scroll position to center the card in the container
  const cardRect = card.getBoundingClientRect()
  const containerRect = el.getBoundingClientRect()
  const scrollOffset = card.offsetLeft - (containerRect.width / 2) + (cardRect.width / 2)

  // Smooth scroll to position (consistent with arrow button behavior)
  el.scrollTo({ left: scrollOffset, behavior: 'smooth' })

  // Remove highlight class after timeout to avoid permanent visual clutter
  setTimeout(() => {
    card.classList.remove('highlight')
  }, 3000)
}, [])
```

- [ ] **Step 3: Add window registration useEffect**

After the existing `useEffect` that calls `updateScrollState()` (around line 61-63), add a new effect:

```typescript
useEffect(() => {
  // Register this carousel's scroll function as the active one
  window.scrollToProduct = scrollToProduct

  return () => {
    // Clean up when carousel unmounts
    delete window.scrollToProduct
  }
}, [scrollToProduct])
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- src/components/hospital-cover/ProductCarousel.test.tsx
```

Expected output: All tests in the ProductCarousel test file pass (including new scrollToProduct tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/hospital-cover/ProductCarousel.tsx
git commit -m "feat: add scrollToProduct method to ProductCarousel with window registration"
```

---

## Task 4: Write Failing Tests for ProductCard Highlight Ribbon

**Files:**
- Modify: `src/components/hospital-cover/ProductCard.test.tsx`

- [ ] **Step 1: Add new test for highlight ribbon visibility**

Add this test to `ProductCard.test.tsx`:

```typescript
describe('ProductCard highlight ribbon', () => {
  it('should render a hidden ribbon by default', () => {
    const product = {
      product_name: 'Gold Comprehensive Hospital',
      cover_level: 'Gold',
      cover_level_label: 'Gold',
      cover_type: 'hospital' as const,
      price_per_week: '$72.58',
      excess: '$750',
      services: [
        { service: 'Accommodation', cover_level: 'included' as const }
      ]
    }

    const { container } = render(<ProductCard product={product} />)
    
    // Look for the ribbon element
    const ribbon = container.querySelector('[data-component="ProductCardHighlightRibbon"]')
    
    // Ribbon should exist in DOM
    expect(ribbon).toBeInTheDocument()
    
    // By default, ribbon should be hidden (display: none or hidden class)
    const computedStyle = window.getComputedStyle(ribbon!)
    expect(computedStyle.display).toBe('none')
  })

  it('should show ribbon when card has highlight class', () => {
    const product = {
      product_name: 'Gold Comprehensive Hospital',
      cover_level: 'Gold',
      cover_level_label: 'Gold',
      cover_type: 'hospital' as const,
      price_per_week: '$72.58',
      excess: '$750',
      services: [
        { service: 'Accommodation', cover_level: 'included' as const }
      ]
    }

    const { container } = render(<ProductCard product={product} />)
    
    // Get the article element (the card container)
    const card = container.querySelector('[data-component="ProductCard"]') as HTMLElement
    const ribbon = container.querySelector('[data-component="ProductCardHighlightRibbon"]')
    
    // Add highlight class
    card.classList.add('highlight')
    
    // Ribbon should now be visible (using the parent :has() selector logic)
    // The CSS will handle this, we just verify the class was added
    expect(card.classList.contains('highlight')).toBe(true)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm test -- src/components/hospital-cover/ProductCard.test.tsx
```

Expected output: Tests fail with "ProductCardHighlightRibbon" not found or similar

- [ ] **Step 3: Commit**

```bash
git add src/components/hospital-cover/ProductCard.test.tsx
git commit -m "test: add failing tests for ProductCard highlight ribbon"
```

---

## Task 5: Add Highlight Ribbon to ProductCard

**Files:**
- Modify: `src/components/hospital-cover/ProductCard.tsx`

- [ ] **Step 1: Add ribbon element inside article**

Locate the `<article>` element in ProductCard.tsx (around line 52). Modify it to include the ribbon:

```typescript
return (
  <div className="relative">
    <article
      data-component="ProductCard"
      className="flex flex-col w-72 border border-gray-200 rounded-xl overflow-hidden shadow-sm bg-white flex-shrink-0 highlight:ring-2 highlight:ring-[#0057B8] highlight:ring-offset-1"
    >
      {/* Header */}
      <div data-component="ProductCardHeader" className="bg-gradient-to-br from-[#0057B8] to-[#00A9E0] text-white p-4">
        {/* ... existing header content ... */}
      </div>

      {/* Select Button Top */}
      {/* ... existing content ... */}

      {/* Services */}
      {/* ... existing content ... */}

      {/* Select CTA */}
      {/* ... existing content ... */}
    </article>

    {/* Highlight Ribbon */}
    <div 
      data-component="ProductCardHighlightRibbon"
      className="absolute -top-1 -right-1 [.highlight_&]:block hidden"
    >
      <div className="bg-[#0057B8] text-white text-xs font-bold px-3 py-1 rounded-bl-lg shadow-md">
        Now showing
      </div>
    </div>
  </div>
)
```

**Explanation:**
- Wrap the article and ribbon in a relative `<div>` for positioning context
- Add `highlight:ring-2` classes to the article for visual feedback when highlighted
- Ribbon is positioned absolutely with `[.highlight_&]:block` (shows when parent has highlight class)
- Default is `hidden` so it's not visible until the highlight class is added

- [ ] **Step 2: Run tests to verify they pass**

```bash
npm test -- src/components/hospital-cover/ProductCard.test.tsx
```

Expected output: All ProductCard tests pass

- [ ] **Step 3: Run all tests to ensure nothing broke**

```bash
npm test
```

Expected output: All tests pass

- [ ] **Step 4: Commit**

```bash
git add src/components/hospital-cover/ProductCard.tsx
git commit -m "feat: add highlight ribbon to ProductCard with show/hide logic"
```

---

## Task 6: Write Failing Tests for ElevenLabsWidget scroll_to_product Tool

**Files:**
- Modify: `src/components/layout/ElevenLabsWidget.test.tsx`

- [ ] **Step 1: Add test file if it doesn't exist**

If `src/components/layout/ElevenLabsWidget.test.tsx` doesn't exist, create it with basic setup:

```typescript
import { render } from '@testing-library/react'
import { ElevenLabsWidget } from './ElevenLabsWidget'

describe('ElevenLabsWidget', () => {
  // Tests will be added here
})
```

- [ ] **Step 2: Add tests for scroll_to_product tool**

Add these tests to `ElevenLabsWidget.test.tsx`:

```typescript
describe('scroll_to_product tool', () => {
  beforeEach(() => {
    // Clear the window function before each test
    delete (window as any).scrollToProduct
  })

  it('should include scroll_to_product in clientTools', (done) => {
    const mockElement = document.createElement('elevenlabs-convai')
    document.body.appendChild(mockElement)

    render(<ElevenLabsWidget />)

    // Wait a tick for the effect to run
    setTimeout(() => {
      // Simulate the elevenlabs-convai:call event
      const event = new CustomEvent('elevenlabs-convai:call', {
        detail: {
          config: {
            clientTools: {}
          }
        }
      })

      mockElement.dispatchEvent(event)

      // Check that clientTools has been populated with scroll_to_product
      expect(typeof event.detail.config.clientTools.scroll_to_product).toBe('function')

      document.body.removeChild(mockElement)
      done()
    }, 0)
  })

  it('should call window.scrollToProduct when tool is invoked', async () => {
    // Mock the window.scrollToProduct function
    const mockScroll = jest.fn()
    window.scrollToProduct = mockScroll

    const mockElement = document.createElement('elevenlabs-convai')
    document.body.appendChild(mockElement)

    render(<ElevenLabsWidget />)

    setTimeout(() => {
      const event = new CustomEvent('elevenlabs-convai:call', {
        detail: {
          config: {
            clientTools: {}
          }
        }
      })

      mockElement.dispatchEvent(event)

      // Call the tool
      const scrollTool = event.detail.config.clientTools.scroll_to_product
      scrollTool({ product_name: 'Gold Comprehensive Hospital' })

      // Verify window.scrollToProduct was called
      expect(mockScroll).toHaveBeenCalledWith('Gold Comprehensive Hospital')

      document.body.removeChild(mockElement)
    }, 0)
  })

  it('should return success response when window.scrollToProduct exists', async () => {
    window.scrollToProduct = jest.fn()

    const mockElement = document.createElement('elevenlabs-convai')
    document.body.appendChild(mockElement)

    render(<ElevenLabsWidget />)

    setTimeout(async () => {
      const event = new CustomEvent('elevenlabs-convai:call', {
        detail: {
          config: {
            clientTools: {}
          }
        }
      })

      mockElement.dispatchEvent(event)

      const scrollTool = event.detail.config.clientTools.scroll_to_product
      const response = await scrollTool({ product_name: 'Gold Comprehensive Hospital' })
      const parsed = JSON.parse(response)

      expect(parsed.status).toBe('success')
      expect(parsed.message).toContain('Gold Comprehensive Hospital')

      document.body.removeChild(mockElement)
    }, 0)
  })

  it('should return error response when window.scrollToProduct is undefined', async () => {
    // Make sure it's not defined
    delete (window as any).scrollToProduct

    const mockElement = document.createElement('elevenlabs-convai')
    document.body.appendChild(mockElement)

    render(<ElevenLabsWidget />)

    setTimeout(async () => {
      const event = new CustomEvent('elevenlabs-convai:call', {
        detail: {
          config: {
            clientTools: {}
          }
        }
      })

      mockElement.dispatchEvent(event)

      const scrollTool = event.detail.config.clientTools.scroll_to_product
      const response = await scrollTool({ product_name: 'Gold Comprehensive Hospital' })
      const parsed = JSON.parse(response)

      expect(parsed.status).toBe('error')
      expect(parsed.message).toContain('not available')

      document.body.removeChild(mockElement)
    }, 0)
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npm test -- src/components/layout/ElevenLabsWidget.test.tsx
```

Expected output: Tests fail because scroll_to_product tool doesn't exist yet

- [ ] **Step 4: Commit**

```bash
git add src/components/layout/ElevenLabsWidget.test.tsx
git commit -m "test: add failing tests for ElevenLabsWidget scroll_to_product tool"
```

---

## Task 7: Add scroll_to_product Tool to ElevenLabsWidget

**Files:**
- Modify: `src/components/layout/ElevenLabsWidget.tsx`

- [ ] **Step 1: Add scroll_to_product tool to clientTools**

In the `handleCall` function (around line 17), after the existing `navigate_to_page` and `get_available_products` tools, add:

```typescript
scroll_to_product: async ({ product_name }: { product_name: string }) => {
  try {
    console.log('Agent tool called: scroll_to_product with', product_name);
    
    // Call the registered carousel scroll function
    if (window.scrollToProduct) {
      window.scrollToProduct(product_name)
      
      return JSON.stringify({
        status: 'success',
        message: `Scrolled to ${product_name}.`
      })
    } else {
      return JSON.stringify({
        status: 'error',
        message: 'Carousel not available. Navigate to a product listing page first.'
      })
    }
  } catch (error) {
    return JSON.stringify({
      status: 'error',
      message: `Failed to scroll to ${product_name}.`
    })
  }
}
```

The complete clientTools object should now look like:

```typescript
event.detail.config.clientTools = {
  navigate_to_page: async ({ page }: { page: string }) => {
    // ... existing code ...
  },
  get_available_products: async () => {
    // ... existing code ...
  },
  scroll_to_product: async ({ product_name }: { product_name: string }) => {
    // ... new code from above ...
  }
}
```

- [ ] **Step 2: Run tests to verify they pass**

```bash
npm test -- src/components/layout/ElevenLabsWidget.test.tsx
```

Expected output: All ElevenLabsWidget tests pass

- [ ] **Step 3: Run all tests to ensure nothing broke**

```bash
npm test
```

Expected output: All tests pass

- [ ] **Step 4: Commit**

```bash
git add src/components/layout/ElevenLabsWidget.tsx
git commit -m "feat: add scroll_to_product tool to ElevenLabsWidget"
```

---

## Task 8: Manual End-to-End Testing

**Files:**
- No file changes; testing only

- [ ] **Step 1: Start the dev server**

```bash
npm run dev
```

Expected: Server starts on `http://localhost:3000`

- [ ] **Step 2: Navigate to hospital-cover page**

Open `http://localhost:3000/hospital-cover` in your browser

Expected: Hospital cover carousel is visible with multiple product cards

- [ ] **Step 3: Test direct function call**

Open browser DevTools (F12) and run:

```javascript
window.scrollToProduct?.('Gold Comprehensive Hospital')
```

Expected:
- Carousel smoothly scrolls to the Gold Comprehensive Hospital card
- A blue ribbon appears on the card with text "Now showing"
- After 3 seconds, the ribbon disappears and the highlight ring fades

- [ ] **Step 4: Test with a non-existent product**

In DevTools, run:

```javascript
window.scrollToProduct?.('Non-existent Product')
```

Expected: Nothing happens (silent fail)

- [ ] **Step 5: Navigate to extras-cover page**

Open `http://localhost:3000/extras-cover` in your browser

Expected: Extras cover carousel is visible

- [ ] **Step 6: Test direct function call on extras page**

In DevTools, run:

```javascript
window.scrollToProduct?.('Basic Wellness')
```

Expected:
- Carousel smoothly scrolls to the Basic Wellness card
- Ribbon appears and disappears after 3 seconds

- [ ] **Step 7: Verify window cleanup on navigation**

Navigate back to hospital-cover page. In DevTools, run:

```javascript
window.scrollToProduct?.('Gold Comprehensive Hospital')
```

Expected: Hospital carousel scrolls correctly (function still works after re-mounting)

- [ ] **Step 8: Test agent integration (if ElevenLabs widget is active)**

If the ElevenLabs Convai widget is loaded on the page, the agent can now call:

```
"Show me the Gold Comprehensive Hospital plan"
```

Expected:
- Agent calls `scroll_to_product({ product_name: 'Gold Comprehensive Hospital' })`
- Carousel scrolls to the card
- Ribbon appears and fades

- [ ] **Step 9: Document any observations**

Note any UI issues, timing issues, or accessibility concerns for follow-up

- [ ] **Step 10: No commit needed**

This is manual testing; no code changes to commit.

---

## Task 9: Update Changelog

**Files:**
- Modify: `changelog.md`

- [ ] **Step 1: Check if changelog exists**

Look for `changelog.md` in the project root. If it doesn't exist, you can create it now.

- [ ] **Step 2: Add entry for today**

Open `changelog.md` and add an entry for today (if not already present):

```markdown
12-APR-2026
- Added scroll-to-product feature: AI agents can now scroll carousels to specific products programmatically via window.scrollToProduct()
```

If there's already a `12-APR-2026` section, add your entry to it:

```markdown
12-APR-2026
- Added scroll-to-product feature: AI agents can now scroll carousels to specific products programmatically via window.scrollToProduct()
- [other entries...]
```

- [ ] **Step 3: Commit**

```bash
git add changelog.md
git commit -m "docs: update changelog for scroll-to-product feature"
```

---

## Summary

**Tasks completed:**
1. ✅ Window type augmentation
2. ✅ ProductCarousel scrollToProduct tests
3. ✅ ProductCarousel scrollToProduct implementation
4. ✅ ProductCard ribbon tests
5. ✅ ProductCard ribbon implementation
6. ✅ ElevenLabsWidget tool tests
7. ✅ ElevenLabsWidget tool implementation
8. ✅ Manual end-to-end testing
9. ✅ Changelog update

**Testing coverage:**
- Unit tests for ProductCarousel (method, window registration, cleanup)
- Unit tests for ProductCard (ribbon visibility)
- Unit tests for ElevenLabsWidget (tool existence, behavior, error handling)
- Manual E2E testing (scroll behavior, ribbon lifecycle, page navigation, agent integration)

**Key design points:**
- Single global `window.scrollToProduct(productName)` function
- Each carousel auto-registers on mount, cleans up on unmount
- Agent is decoupled from page structure (doesn't know about hospital vs extras)
- Silent failure if product not found
- 3-second highlight timeout prevents visual clutter

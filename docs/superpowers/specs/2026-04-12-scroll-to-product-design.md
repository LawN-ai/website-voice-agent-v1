# Scroll-to-Product Feature Design

**Date:** 12-APR-2026  
**Status:** Approved  
**Feature:** Allow programmatic scrolling of product carousels to a specific product card with visual feedback

---

## Overview

This feature enables scrolling a product carousel to display a specific product card in the center of the viewport with visual highlighting. It supports both hospital cover and extras cover carousels and is triggered primarily by the event-driven system for AI agent integration, but can also be called directly as a function.

---

## Requirements

### Functional Requirements

1. **Scroll to Product** — Given a product name, scroll the carousel to center that product card in the viewport
2. **Graceful Edge Cases** — Handle edge cases where centering is impossible (first card, last card) by scrolling to the nearest valid position
3. **Smooth Animation** — Use smooth scrolling behavior consistent with existing arrow button navigation
4. **Visual Feedback** — Display a visual indicator (ribbon/label/tag) on the scrolled-to product card to highlight it as the focused product
5. **Reusable** — Work with both hospital cover and extras cover carousels without duplication
6. **Event-Driven** — Integrate with existing `AppEventListener` event system for AI agent triggering
7. **Direct Function Access** — Expose as a callable function for direct component usage if needed

### Non-Functional Requirements

- No breaking changes to existing ProductCarousel component
- Silent failure if product not found (no errors thrown)
- Highlight clears after a timeout to avoid permanent visual noise
- Minimal performance impact on carousel rendering

---

## Architecture

### Component Structure

```
ProductCarousel.tsx
├── scrollToProduct() method (NEW)
├── useImperativeHandle() to expose method (NEW)
├── Register function to window.scrollToProduct on mount (NEW)
└── [existing carousel logic]

ProductCard.tsx
├── Highlight ribbon/tag (NEW, conditional)
└── [existing card layout]

ElevenLabsWidget.tsx
├── New agent tool: scroll_to_product() (NEW)
└── [existing navigate_to_page, get_available_products]

Window Augmentation (globals.d.ts)
└── window.scrollToProduct?: (productName: string) => void (NEW type)
```

### Data Flow

```
1. AI Agent calls scroll_to_product({ product_name: "Gold Comprehensive Hospital" })
    ↓
2. ElevenLabsWidget injects tool and calls window.scrollToProduct('Gold Comprehensive Hospital')
    ↓
3. Active page's carousel has registered its scrollToProduct function to window
    ↓
4. ProductCarousel.scrollToProduct():
   - Finds card matching productName
   - Adds 'highlight' class to card (visual feedback)
   - Calculates center scroll position
   - Calls scrollTo({ left: position, behavior: 'smooth' })
   - Schedules highlight removal after 3 seconds
    ↓
5. ElevenLabsWidget returns success response to LLM
```

### Key Design Decision: Agent Decoupling

The agent is completely decoupled from internal page structure:
- Agent doesn't know about "hospital-cover" vs "extras-cover" pages
- Agent just calls `scroll_to_product({ product_name })`
- The current page's carousel automatically handles it (via window registration)
- If the agent navigates to a different product category, the new page's carousel registers itself

---

## Implementation Details

### 1. Window Type Augmentation (globals.d.ts)

Create or update global type definitions:

```typescript
declare global {
  interface Window {
    scrollToProduct?: (productName: string) => void
  }
}

export {}
```

### 2. ProductCarousel Changes

#### 2a. Add scrollToProduct Method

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

#### 2b. Register Function to Window on Mount

Add this effect to ProductCarousel:

```typescript
useEffect(() => {
  // Register this carousel's scroll function as the active one
  window.scrollToProduct = scrollToProduct

  return () => {
    // Clean up when carousel unmounts (e.g., page navigation)
    delete window.scrollToProduct
  }
}, [scrollToProduct])
```

**Result:** Each page's carousel automatically becomes "active" when mounted and registers itself globally. When the page unmounts, the function is cleaned up. If the agent navigates to a different product category, the new page's carousel registers and replaces the previous one.

**Note:** No need for `useImperativeHandle` or `forwardRef` since we're using the window registration pattern instead.

### ProductCard Changes

#### 1. Add Highlight Ribbon

Add a new conditional element to ProductCard that appears when the card has the `highlight` class:

```typescript
<div className="relative">
  {/* Existing card content */}
  <article
    data-component="ProductCard"
    className="flex flex-col w-72 border border-gray-200 rounded-xl overflow-hidden shadow-sm bg-white flex-shrink-0 highlight:ring-2 highlight:ring-[#0057B8] highlight:ring-offset-1"
  >
    {/* Card content */}
  </article>

  {/* Ribbon indicator - positioned absolutely */}
  <div className="absolute -top-1 -right-1 [.highlight_&]:block hidden">
    <div className="bg-[#0057B8] text-white text-xs font-bold px-3 py-1 rounded-bl-lg shadow-md">
      Now showing
    </div>
  </div>
</div>
```

The ribbon becomes visible only when the parent has the `highlight` class, via the `:has()` selector or adjacent sibling logic.

### 3. ElevenLabsWidget Changes

Add a new agent tool `scroll_to_product` to the clientTools object:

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

**Key points:**
- No knowledge of hospital vs extras — just accepts product name
- Calls the globally registered function (which is whichever carousel is currently mounted)
- Returns success/error response to LLM
- Silent failure if carousel not available (user might be on home page)

### 4. Usage Examples

#### From AI Agent (via ElevenLabsWidget)

```typescript
// LLM calls the scroll_to_product tool
// ElevenLabsWidget injects it and calls:
window.scrollToProduct?.('Gold Comprehensive Hospital')
```

The agent is completely decoupled:
```
LLM: "Show me the Gold Comprehensive Hospital plan"
  ↓
Agent calls: scroll_to_product({ product_name: 'Gold Comprehensive Hospital' })
  ↓
ElevenLabsWidget calls: window.scrollToProduct('Gold Comprehensive Hospital')
  ↓
Active carousel's scrollToProduct method executes
```

#### Direct Function Call from Component

```typescript
// In a component on the hospital-cover or extras-cover page
const handleQuickScroll = () => {
  window.scrollToProduct?.('Gold Comprehensive Hospital')
}

return (
  <button onClick={handleQuickScroll}>
    Jump to Gold Plan
  </button>
)
```

#### How It Works Across Pages

1. User navigates to `/hospital-cover`
   - Hospital carousel mounts, registers `window.scrollToProduct`
   
2. Agent calls `scroll_to_product('Gold Comprehensive Hospital')`
   - Hospital carousel scrolls and highlights the card
   
3. User/Agent navigates to `/extras-cover`
   - Hospital carousel unmounts (cleans up `window.scrollToProduct`)
   - Extras carousel mounts, registers new `window.scrollToProduct`
   
4. Agent calls `scroll_to_product('Basic Wellness')`
   - Extras carousel scrolls and highlights the card

---

## Error Handling

| Scenario | Behavior |
|----------|----------|
| Product not found | Silent fail, no error thrown, no visual change |
| carousel ref is null | Silent fail, no error thrown |
| carouselRef.current missing scrollToProduct | Silent fail, no error thrown |
| Empty product name | Silent fail (no matches found) |

---

## Testing Strategy

### Unit Tests (ProductCarousel)

- ✅ scrollToProduct finds correct product by name
- ✅ scrollToProduct scrolls to calculated center position
- ✅ scrollToProduct adds/removes highlight class
- ✅ scrollToProduct handles product not found gracefully
- ✅ Highlight timeout removes class after 3 seconds
- ✅ Window registration: function registers on mount
- ✅ Window registration: function cleans up on unmount
- ✅ Edge case: first product centers as close as possible
- ✅ Edge case: last product centers as close as possible

### Unit Tests (ElevenLabsWidget)

- ✅ scroll_to_product tool exists in clientTools
- ✅ Tool calls window.scrollToProduct with product name
- ✅ Tool returns success when window.scrollToProduct exists
- ✅ Tool returns error when window.scrollToProduct is undefined

### Manual Testing (E2E)

- ✅ Navigate to hospital-cover page
- ✅ Agent calls scroll_to_product('Gold Comprehensive Hospital')
- ✅ Carousel scrolls and highlights the correct product
- ✅ Ribbon appears and disappears after 3 seconds
- ✅ Navigate to extras-cover page
- ✅ Agent calls scroll_to_product('Basic Wellness')
- ✅ Extras carousel scrolls and highlights the correct product
- ✅ Navigate back to hospital-cover
- ✅ Agent can scroll hospital products again
- ✅ Direct function call: window.scrollToProduct('Gold Comprehensive Hospital') works
- ✅ Non-existent product name fails silently

---

## Scope & Constraints

### In Scope

- Scroll-to-product by name for both carousel types
- Smooth centering behavior
- Visual highlight ribbon with auto-cleanup
- Event-driven integration
- Direct function access via ref

### Out of Scope

- Scroll by product index (can be added later)
- Scroll by product slug (can be added later)
- Multi-carousel coordination (e.g., scroll multiple carousels at once)
- Custom highlight styling per call (uses single ribbon design)

---

## Future Enhancements

1. **Scroll by index or slug** — Extend scrollToProduct to accept multiple identifiers
2. **Configurable highlight duration** — Allow callers to specify how long ribbon stays visible
3. **Highlight styling options** — Allow custom ribbon text or styling per call
4. **Scroll lock** — Prevent user scrolling while AI agent scroll is in progress (optional)

---

## Files Modified

- `src/lib/globals.d.ts` — Add Window type augmentation for scrollToProduct
- `src/components/hospital-cover/ProductCarousel.tsx` — Add scrollToProduct method + window registration effect
- `src/components/hospital-cover/ProductCard.tsx` — Add highlight ribbon element + highlight class styles
- `src/components/layout/ElevenLabsWidget.tsx` — Add scroll_to_product agent tool
- `src/components/hospital-cover/ProductCarousel.test.tsx` — Add tests for scrollToProduct method and window registration
- `src/components/hospital-cover/ProductCard.test.tsx` — Add tests for highlight rendering
- `src/components/layout/ElevenLabsWidget.test.tsx` — Add tests for new agent tool

---

## Notes

- **Window registration:** Only the currently mounted carousel's scrollToProduct function is registered to `window.scrollToProduct`. When the page unmounts, it cleans up.
- **Automatic page routing:** Navigating between hospital-cover and extras-cover pages automatically swaps which carousel's function is active.
- **Agent decoupling:** The agent never knows about page routes or carousel types. It just calls `scroll_to_product({ product_name })`.
- **Type safety:** TypeScript augmentation in globals.d.ts ensures type checking on `window.scrollToProduct`.
- **The highlight class** is added/removed dynamically; no changes to component state needed
- **The 3-second timeout** is arbitrary and can be adjusted based on UX feedback
- **Product name matching** uses `textContent.includes()` for flexibility (case-sensitive)
- If needed, product matching could be made more robust by comparing against product object directly instead of text content

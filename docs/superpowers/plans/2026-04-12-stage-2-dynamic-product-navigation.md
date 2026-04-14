# Stage 2 Dynamic Product Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable AI agents to discover available insurance products and navigate to product detail pages via guided tool calls.

**Architecture:** Event-driven communication between ElevenLabsWidget (LLM tool handler) and AppEventListener (product provider). When agent calls `get_available_products()`, widget dispatches `app:get-products` event, AppEventListener responds with `app:products-ready` event containing formatted product data.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, custom event system

---

## Task 1: Add Helper Function to Format Products

**Files:**
- Modify: `src/lib/products.ts` (add new export)

**Context:** Both ElevenLabsWidget and AppEventListener need to format products consistently. This helper centralizes that logic.

- [ ] **Step 1: Open products.ts and review existing utilities**

File: `src/lib/products.ts`

Review the existing functions: `getProducts()`, `getExtrasProducts()`, `slugify()`. You'll use these to build the new helper.

- [ ] **Step 2: Add the helper function to products.ts**

Add this function at the end of the file, before the exports:

```typescript
export interface ProductForAgent {
  product_name: string
  cover_type: 'hospital' | 'extras'
  cover_level: string
  price_per_week: string
  excess?: string
  path: string
  services: Array<{
    service: string
    cover_level: 'included' | 'restricted' | 'excluded'
  }>
}

export function getProductsForAgent(): ProductForAgent[] {
  const hospitalProducts = getProducts().map(p => {
    const slug = slugify(p.product_name)
    return {
      product_name: p.product_name,
      cover_type: 'hospital' as const,
      cover_level: p.hospital_cover_level,
      price_per_week: p.price_per_week,
      excess: p.excess,
      path: `/hospital-cover/${slug}`,
      services: p.hospital_services,
    }
  })

  const extrasProducts = getExtrasProducts().map(p => {
    const slug = slugify(p.product_name)
    return {
      product_name: p.product_name,
      cover_type: 'extras' as const,
      cover_level: p.extras_cover_level,
      price_per_week: p.price_per_week,
      path: `/extras-cover/${slug}`,
      services: p.extras_services,
    }
  })

  return [...hospitalProducts, ...extrasProducts]
}
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npm run build`

Expected: No TypeScript errors related to products.ts

- [ ] **Step 4: Commit**

```bash
git add src/lib/products.ts
git commit -m "feat: add getProductsForAgent helper function

Centralizes product formatting for LLM consumption.
Returns all hospital and extras products with paths and services.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 2: Update ElevenLabsWidget — Add get_available_products Tool

**Files:**
- Modify: `src/components/layout/ElevenLabsWidget.tsx:17-41` (expand clientTools object)

**Context:** Add the new async tool to the clientTools object. This tool will dispatch an event and listen for a response.

- [ ] **Step 1: Open ElevenLabsWidget.tsx**

File: `src/components/layout/ElevenLabsWidget.tsx`

Locate the `handleCall` function around line 13.

- [ ] **Step 2: Add the get_available_products tool to clientTools**

After the `navigate_to_page` function (after line 40), add this new tool:

```typescript
        get_available_products: async () => {
          return new Promise<string>((resolve) => {
            // Set up listener for response event
            const handleProductsReady = (event: Event) => {
              const customEvent = event as CustomEvent
              const { products } = customEvent.detail

              // Clean up listener
              window.removeEventListener('app:products-ready', handleProductsReady)

              // Return data to LLM with context message
              resolve(
                JSON.stringify({
                  status: 'success',
                  message:
                    "Here are all available insurance plans. You can present these options to the user and help them choose. Call navigate_to_page(path) with any product's path to show full details.",
                  products: products,
                })
              )
            }

            // Register listener first
            window.addEventListener('app:products-ready', handleProductsReady)

            // Dispatch request event
            window.dispatchEvent(new CustomEvent('app:get-products'))

            // Timeout fallback (5 seconds)
            setTimeout(() => {
              window.removeEventListener('app:products-ready', handleProductsReady)
              resolve(
                JSON.stringify({
                  status: 'error',
                  message: 'Failed to fetch products (timeout)',
                })
              )
            }, 5000)
          })
        },
```

Make sure to add a comma after the closing brace of `navigate_to_page` function if not already present.

- [ ] **Step 3: Verify syntax**

Run: `npm run build`

Expected: No TypeScript or syntax errors in ElevenLabsWidget.tsx

- [ ] **Step 4: Commit**

```bash
git add src/components/layout/ElevenLabsWidget.tsx
git commit -m "feat: add get_available_products tool to ElevenLabsWidget

Tool dispatches app:get-products event and listens for
app:products-ready response. Returns formatted product list to LLM
with context message. 5-second timeout fallback.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 3: Update ElevenLabsWidget — Enhance navigate_to_page Response

**Files:**
- Modify: `src/components/layout/ElevenLabsWidget.tsx:18-40` (inside navigate_to_page function)

**Context:** Make the `navigate_to_page` response context-aware. When navigating to product category pages, include guidance to call `get_available_products()`.

- [ ] **Step 1: Locate the navigate_to_page function in ElevenLabsWidget.tsx**

The function starts around line 18. Find this section:

```typescript
navigate_to_page: async ({ page }: { page: string }) => {
  try {
    // Dispatch the app:navigate event
    window.dispatchEvent(
      new CustomEvent('app:navigate', {
        detail: { path: page }
      })
    )

    // Return success response to the LLM
    return JSON.stringify({
      status: "success",
      current_path: page,
      page_title: 'Navigation Page',
      message: `Navigated to ${page} successfully.`
    })
```

- [ ] **Step 2: Replace the navigate_to_page function with context-aware version**

Replace the entire function with this updated version:

```typescript
        navigate_to_page: async ({ page }: { page: string }) => {
          try {
            // Dispatch the app:navigate event
            window.dispatchEvent(
              new CustomEvent('app:navigate', {
                detail: { path: page },
              })
            )

            // Determine if this is a product category page
            const isProductCategory = page === '/hospital-cover' || page === '/extras-cover'

            // Return context-aware response to the LLM
            const response = {
              status: 'success',
              current_path: page,
              page_title: isProductCategory ? 'Insurance Plans' : 'Navigation Page',
              message: isProductCategory
                ? `Navigated to ${page}. Call get_available_products() to see available plans.`
                : `Navigated to ${page} successfully.`,
            }

            if (isProductCategory) {
              response['suggested_next_action'] = 'get_available_products'
            }

            return JSON.stringify(response)
          } catch (error) {
            return JSON.stringify({
              status: 'error',
              message: `Failed to navigate to ${page}. An unexpected error occurred.`,
            })
          }
        },
```

- [ ] **Step 3: Verify syntax and types**

Run: `npm run build`

Expected: No TypeScript or syntax errors

- [ ] **Step 4: Commit**

```bash
git add src/components/layout/ElevenLabsWidget.tsx
git commit -m "feat: enhance navigate_to_page response with context-aware guidance

When navigating to /hospital-cover or /extras-cover, include
'suggested_next_action' field and message instructing agent to
call get_available_products().

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 4: Update AppEventListener — Add Product Request Handler

**Files:**
- Modify: `src/components/layout/AppEventListener.tsx` (add import and event listener)

**Context:** AppEventListener now needs to handle the `app:get-products` event. When it receives this event, it will fetch products using the helper function and dispatch a response event.

- [ ] **Step 1: Open AppEventListener.tsx and review current structure**

File: `src/components/layout/AppEventListener.tsx`

Review the existing `app:navigate` event listener. You'll add a similar listener for `app:get-products`.

- [ ] **Step 2: Add import for the new helper function**

At the top of the file, add this import:

```typescript
import { getProductsForAgent } from '@/lib/products'
```

The full import section should now look like:

```typescript
'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { getProductsForAgent } from '@/lib/products'
```

- [ ] **Step 3: Add the app:get-products event handler**

Inside the `useEffect` hook, after the `app:navigate` listener setup, add this new listener:

```typescript
    const handleGetProducts = () => {
      try {
        const products = getProductsForAgent()
        window.dispatchEvent(
          new CustomEvent('app:products-ready', {
            detail: { products },
          })
        )
      } catch (error) {
        console.error('Failed to fetch products:', error)
        // Dispatch error response
        window.dispatchEvent(
          new CustomEvent('app:products-ready', {
            detail: { products: [], error: true },
          })
        )
      }
    }

    window.addEventListener('app:get-products', handleGetProducts)
```

This should be placed right after the `window.addEventListener('app:navigate', handleNavigate)` line.

- [ ] **Step 4: Clean up the new listener in the return function**

In the cleanup function (the return statement at the end of useEffect), add:

```typescript
      window.removeEventListener('app:get-products', handleGetProducts)
```

The complete return statement should look like:

```typescript
    return () => {
      window.removeEventListener('app:navigate', handleNavigate)
      window.removeEventListener('app:get-products', handleGetProducts)
    }
```

- [ ] **Step 5: Review the complete file**

Your AppEventListener.tsx should now have:
- Two imports: `useRouter` and `getProductsForAgent`
- Two event listeners: `app:navigate` and `app:get-products`
- Two cleanup listeners in the return function

- [ ] **Step 6: Verify TypeScript compiles**

Run: `npm run build`

Expected: No TypeScript errors

- [ ] **Step 7: Commit**

```bash
git add src/components/layout/AppEventListener.tsx
git commit -m "feat: add app:get-products event handler to AppEventListener

Listens for app:get-products event, fetches products using
getProductsForAgent(), and dispatches app:products-ready response
event with product data.

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 5: Update Changelog

**Files:**
- Modify: `changelog.md`

**Context:** Document the Stage 2 implementation in the changelog.

- [ ] **Step 1: Open changelog.md**

File: `changelog.md`

- [ ] **Step 2: Add Stage 2 entry**

Under the 12-APR-2026 date header, add this new entry:

```
- Implemented Stage 2: Dynamic product navigation - Added get_available_products() tool for product discovery and enhanced navigate_to_page() with context-aware guidance for product category pages; added event-driven request/response pattern (app:get-products / app:products-ready)
```

The file should look like:

```
12-APR-2026
- Implemented app event listener system for navigation - added AppEventListener component that listens for app:navigate events and triggers router.push() for vendor-agnostic navigation control
- Fixed ProductCard.test.tsx: updated test queries to handle multiple select links (top and bottom buttons) by using getAllByRole with index
- Implemented Stage 2: Dynamic product navigation - Added get_available_products() tool for product discovery and enhanced navigate_to_page() with context-aware guidance for product category pages; added event-driven request/response pattern (app:get-products / app:products-ready)
```

- [ ] **Step 3: Commit**

```bash
git add changelog.md
git commit -m "chore: update changelog for Stage 2 implementation

Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>"
```

---

## Task 6: Manual Testing — Full Agent Flow

**Files:**
- Test: Browser manual testing (no file changes)

**Context:** Test the complete Stage 2 flow end-to-end using the AI agent interface.

- [ ] **Step 1: Start the dev server**

Run: `npm run dev`

Expected: Server starts on http://localhost:3000

- [ ] **Step 2: Open the application in browser**

URL: http://localhost:3000

Should see the homepage with the ElevenLabs widget.

- [ ] **Step 3: Test navigation to product category page**

Interact with AI agent or manually navigate to: http://localhost:3000/hospital-cover

Expected: You should see the Hospital Cover products page

- [ ] **Step 4: Verify navigate_to_page response in console**

Open browser DevTools (F12) and check the Console tab.

Look for logs from the ElevenLabsWidget when you trigger navigation. You should see the navigate_to_page event being dispatched.

- [ ] **Step 5: Test get_available_products via AI agent**

Tell the AI agent: "Show me hospital plans" or similar

Expected:
- Agent navigates to /hospital-cover
- Agent receives navigate_to_page response with `suggested_next_action: "get_available_products"`
- Agent calls get_available_products()
- Agent receives product list with message and all products
- Agent presents available plans to you

- [ ] **Step 6: Test product detail page navigation**

From the product list, ask the agent to show details for a specific product (e.g., "Show me the Gold plan")

Expected:
- Agent calls navigate_to_page with the product's path
- Browser navigates to detail page (e.g., /hospital-cover/gold-comprehensive-hospital)
- Detail page loads with full product information

- [ ] **Step 7: Verify no console errors**

In DevTools Console, verify:
- No JavaScript errors (red X icons)
- No warnings about missing event handlers
- Events are being dispatched and listened to correctly

If you see errors, note them for debugging in the next step.

- [ ] **Step 8: Test with extras products**

Repeat the flow but ask for extras/supplementary insurance:

Expected:
- Same flow as hospital products
- Agent navigates to /extras-cover
- get_available_products returns extras products with /extras-cover/* paths
- Navigation to extras detail pages works

---

## Summary

**Completed features:**

✅ New `get_available_products()` tool with event-driven request/response  
✅ Enhanced `navigate_to_page()` with context-aware guidance  
✅ Event system: `app:get-products` request → `app:products-ready` response  
✅ Helper function to format products for LLM consumption  
✅ Full product details (all services) returned to agent  
✅ Timeout fallback (5 seconds) for product requests  

**Event flow:**

```
1. Agent navigates to /hospital-cover
2. navigate_to_page() returns: "Call get_available_products()"
3. Agent calls get_available_products()
4. Tool dispatches app:get-products event
5. AppEventListener receives event, fetches products
6. AppEventListener dispatches app:products-ready event
7. Tool receives response, returns products to agent
8. Agent shows products to user
9. User selects product
10. Agent calls navigate_to_page(product.path)
11. Detail page loads
```

---

## Testing Checklist

- [ ] `npm run build` passes (no TypeScript errors)
- [ ] All 9 ProductCard tests still pass: `npm test -- ProductCard.test.tsx`
- [ ] Agent can navigate to /hospital-cover and /extras-cover
- [ ] Agent receives context-aware guidance messages
- [ ] Agent can call get_available_products() and receive full product list
- [ ] Agent can navigate to product detail pages
- [ ] No console errors during any operation
- [ ] Response time for get_available_products() is < 1 second (event delay acceptable)
- [ ] Timeout fallback works if event doesn't respond in 5 seconds

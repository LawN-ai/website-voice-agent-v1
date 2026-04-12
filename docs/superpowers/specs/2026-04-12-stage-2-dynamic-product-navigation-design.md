# Stage 2: Dynamic Product Navigation — Design Spec

**Date:** 12-APR-2026  
**Status:** Design Approved  
**Scope:** Extend AI agent navigation to product detail pages via discovery and context-aware guidance

---

## Overview

Stage 1 established a vendor-agnostic event-based navigation system for simple routes (homepage, category pages). Stage 2 extends this to support product detail pages by introducing a discovery mechanism that returns available products with pre-constructed paths, and enhancing the navigation tool to provide context-aware guidance about what the agent should do next.

The design leverages existing infrastructure (`AppEventListener`, event system, `navigate_to_page()`) and adds one new LLM tool (`get_available_products()`).

---

## Problem Statement

The AI agent currently has no way to:
1. Discover what products are available
2. Learn the URLs/paths to product detail pages
3. Receive guidance about what actions are available after navigating to certain pages

This blocks the agent from helping users navigate to specific hospital or extras cover plans.

---

## Solution: Discovery + Context-Aware Navigation

### New Tool: `get_available_products()`

**Purpose:** Return all available hospital and extras products with complete details, including pre-constructed paths to detail pages.

**Function signature:**
```javascript
get_available_products()
```

**Request:** No parameters required.

**Response format:**
```json
{
  "status": "success",
  "message": "Here are all available insurance plans. You can present these options to the user and help them choose. Call navigate_to_page(path) with any product's path to show full details.",
  "products": [
    {
      "product_name": "Gold Comprehensive Hospital",
      "cover_type": "hospital",
      "cover_level": "Gold",
      "price_per_week": "$72.58",
      "excess": "$750",
      "path": "/hospital-cover/gold-comprehensive-hospital",
      "services": [
        { "service": "Accommodation", "cover_level": "included" },
        { "service": "Brain and nervous system", "cover_level": "included" },
        { "service": "Cancer care", "cover_level": "included" },
        // ... all 30 services ...
      ]
    },
    {
      "product_name": "Basic Accident Only Hospital",
      "cover_type": "hospital",
      "cover_level": "Basic",
      "price_per_week": "$45.00",
      "excess": "$1000",
      "path": "/hospital-cover/basic-accident-only-hospital",
      "services": [
        { "service": "Accident cover", "cover_level": "included" },
        { "service": "Emergency care", "cover_level": "included" }
      ]
    },
    {
      "product_name": "Gold Extras",
      "cover_type": "extras",
      "cover_level": "Gold",
      "price_per_week": "$15.99",
      "path": "/extras-cover/gold-extras",
      "services": [
        { "service": "Dental", "cover_level": "included" },
        { "service": "Optical", "cover_level": "included" },
        { "service": "Physiotherapy", "cover_level": "included" }
        // ... all services ...
      ]
    }
    // ... more products ...
  ]
}
```

**Data included per product:**
- `product_name` — Display name (e.g., "Gold Comprehensive Hospital")
- `cover_type` — Either "hospital" or "extras"
- `cover_level` — Level label (e.g., "Gold", "Basic")
- `price_per_week` — Formatted price (e.g., "$72.58")
- `excess` — Excess amount (hospital only, omitted for extras)
- `path` — Full pre-constructed path to detail page (e.g., "/hospital-cover/gold-comprehensive-hospital")
- `services` — Full list of all covered services with their cover level (included, restricted, or excluded)

**Implementation notes:**
- Combine both hospital and extras products in one response
- Path constructed as `/{cover_type}-cover/{slugify(product_name)}`
- Uses existing `slugify()`, `getProducts()`, `getExtrasProducts()` utilities
- No filtering or search — returns all products

---

### Enhanced Tool: `navigate_to_page()` (Context-Aware Response)

**Existing behavior unchanged:** Tool takes a path and dispatches `app:navigate` event.

**New feature:** Response payload now includes context-aware guidance that tells the agent what to do next.

**Response when navigating to product category pages:**

When agent navigates to `/hospital-cover` or `/extras-cover`:
```json
{
  "status": "success",
  "current_path": "/hospital-cover",
  "page_title": "Hospital Cover Products",
  "message": "Navigated to Hospital Cover products. Call get_available_products() to see available plans.",
  "suggested_next_action": "get_available_products"
}
```

**Response when navigating to other pages:**

When agent navigates to `/`, `/about`, detail pages, etc.:
```json
{
  "status": "success",
  "current_path": "/",
  "page_title": "Home",
  "message": "Navigated to Home successfully."
}
```

**Implementation notes:**
- In `ElevenLabsWidget.tsx`, check destination path in `navigate_to_page()` handler
- Paths `/hospital-cover` and `/extras-cover` trigger context guidance
- All other paths return simple success message
- No validation — assumes paths are valid (happy path only)

---

## Agent Interaction Flow

### Scenario: User asks "Show me hospital plans"

```
1. User: "Show me hospital insurance plans"
   
2. Agent calls: navigate_to_page('/hospital-cover')
   
3. App responds:
   {
     "status": "success",
     "message": "Navigated to Hospital Cover. Call get_available_products() to see available plans.",
     "suggested_next_action": "get_available_products"
   }
   
4. Agent calls: get_available_products()
   
5. App responds with full product list (see above)
   
6. Agent presents options to user:
   "I found 3 hospital plans:
    - Gold Comprehensive: $72.58/week, covers 30 services
    - Silver Standard: $50.00/week, covers 25 services  
    - Basic Accident: $45.00/week, covers 5 services
    Which would you like to see?"
   
7. User: "Show me Gold"
   
8. Agent calls: navigate_to_page('/hospital-cover/gold-comprehensive-hospital')
   
9. App navigates to detail page via AppEventListener
   
10. Detail page loads with full product information (existing functionality)
```

---

## System Architecture

```
External LLM Agent (ElevenLabs)
         │
         │ Tool calls
         ▼
┌─────────────────────────────────────────────────────────────┐
│ ElevenLabsWidget (LLM Tool Interface)                        │
├─────────────────────────────────────────────────────────────┤
│ handleCall(event)                                             │
│                                                               │
│  navigate_to_page(path)                                      │
│  ├─ Dispatch app:navigate event                              │
│  └─ Return context-aware response (synchronous)              │
│                                                               │
│  get_available_products()                [NEW]                │
│  ├─ Dispatch app:get-products event                          │
│  ├─ Listen for app:products-ready event (async)              │
│  ├─ Extract products from event detail                       │
│  └─ Return product list to LLM (slight delay)                │
│                                                               │
└─────────────────────────────────────────────────────────────┘
         │                          ▲
         │                          │
    Event dispatch             Event response
         │                          │
         ├─ app:navigate ───────────┤
         │                          │
         └─ app:get-products        │ app:products-ready
                    │               │
                    ▼               │
┌──────────────────────────────────────────┐
│ AppEventListener                         │
├──────────────────────────────────────────┤
│ Listen for app:navigate                  │
│ ├─ Extract path                          │
│ └─ Call router.push(path)                │
│                                          │
│ Listen for app:get-products      [NEW]   │
│ ├─ Fetch products & construct data       │
│ ├─ Dispatch app:products-ready event     │
│ └─ (no return value needed)              │
└──────────────────────────────────────────┘
         │
         │ router.push()
         ▼
    Next.js Router → Page loads (detail page)
```

**Note:** `get_available_products()` is async due to event-driven communication. There is a slight delay (~10-50ms) between tool call and response while events are dispatched and handled. This is acceptable for a prototype.

---

## Event-Driven Data Flow for `get_available_products()`

The tool is async due to event-driven communication between ElevenLabsWidget and AppEventListener.

**Event sequence:**
```
1. LLM calls get_available_products() tool
   ↓
2. ElevenLabsWidget.handleCall receives the call
   ↓
3. Tool handler registers listener for app:products-ready event
   ↓
4. Tool handler dispatches app:get-products event
   ↓
5. AppEventListener receives app:get-products event
   ↓
6. AppEventListener fetches products and dispatches app:products-ready event
   ↓
7. ElevenLabsWidget listener receives app:products-ready event
   ↓
8. Tool handler resolves promise with products data
   ↓
9. Products returned to LLM
```

**Event names:**
- `app:get-products` — Request for products (ElevenLabsWidget → AppEventListener)
- `app:products-ready` — Response with products (AppEventListener → ElevenLabsWidget)

**Timeout:** 5 seconds fallback if response event doesn't arrive

---

## Changes Required

### 1. `src/components/layout/ElevenLabsWidget.tsx`

**Add new tool (async/event-driven):**
```javascript
get_available_products: async () => {
  return new Promise((resolve) => {
    // Set up listener for response event
    const handleProductsReady = (event: Event) => {
      const customEvent = event as CustomEvent
      const { products } = customEvent.detail
      
      // Clean up listener
      window.removeEventListener('app:products-ready', handleProductsReady)
      
      // Return data to LLM with context message
      resolve(JSON.stringify({
        status: "success",
        message: "Here are all available insurance plans. You can present these options to the user and help them choose. Call navigate_to_page(path) with any product's path to show full details.",
        products: products
      }))
    }
    
    // Register listener first
    window.addEventListener('app:products-ready', handleProductsReady)
    
    // Dispatch request event
    window.dispatchEvent(new CustomEvent('app:get-products'))
    
    // Timeout fallback (5 seconds)
    setTimeout(() => {
      window.removeEventListener('app:products-ready', handleProductsReady)
      resolve(JSON.stringify({
        status: "error",
        message: "Failed to fetch products (timeout)"
      }))
    }, 5000)
  })
}
```

**Update navigate_to_page tool:**
- Check if destination is `/hospital-cover` or `/extras-cover`
- Return context-aware message with suggested_next_action
- Maintain simple success message for other paths
- (Implementation unchanged from Stage 1)

### 2. `src/components/layout/AppEventListener.tsx`

**Add new event listener:**
```javascript
const handleGetProducts = () => {
  // Fetch products from utilities
  const hospitalProducts = getProducts().map(p => ({...}))
  const extrasProducts = getExtrasProducts().map(p => ({...}))
  const allProducts = [...hospitalProducts, ...extrasProducts]
  
  // Dispatch response event with products
  window.dispatchEvent(new CustomEvent('app:products-ready', {
    detail: { products: allProducts }
  }))
}

window.addEventListener('app:get-products', handleGetProducts)
```

### 3. `src/lib/products.ts`

**Add helper function (optional):**
```javascript
export function getProductsForAgent(): ProductForAgent[] {
  // Combines hospital and extras products
  // Constructs paths: /{type}-cover/{slug}
  // Returns formatted data for LLM
  // Handles both hospital and extras separately
}
```

This keeps the tool logic clean by delegating data preparation to a utility function.

---

## Scope & Constraints

### In Scope
- Add `get_available_products()` tool returning all products with paths
- Enhance `navigate_to_page()` response to include context-aware guidance
- Support both hospital and extras products in single response
- Pre-construct all paths (no client-side path construction)

### Out of Scope (for this stage)
- Input validation (assumes agent passes valid paths/slugs)
- Error handling for invalid products
- Filtering or search capabilities
- Product comparison tools
- Pagination (all products returned in one response)

### Happy Path Only
- Assumes `navigate_to_page()` paths are valid
- Assumes `get_available_products()` is called at appropriate times (agent learns this from response guidance)
- No error recovery or fallback behaviors

---

## Testing Strategy

### Manual Testing (Agent Interaction)
1. Load home page
2. Agent says: "Show me hospital plans"
3. Verify agent navigates to `/hospital-cover`
4. Verify response includes `suggested_next_action: "get_available_products"`
5. Verify agent calls `get_available_products()`
6. Verify response includes all hospital products with correct paths
7. Verify agent can present products to user
8. User selects a product
9. Verify agent calls `navigate_to_page('/hospital-cover/gold-comprehensive-hospital')`
10. Verify detail page loads correctly

### Existing Tests
- ProductCard.test.tsx — No changes needed (paths already correct)
- No new unit tests required for this stage (tool logic is straightforward)

---

## Future Enhancements

1. **Input validation:** Validate slugs exist before navigation
2. **Error handling:** Return meaningful errors for invalid products
3. **Search/Filter:** Add `search_products(query)` tool
4. **Comparison:** Add `compare_products(slug1, slug2)` tool
5. **Recommendations:** Add `get_recommended_products(age, health_profile)` tool
6. **Pagination:** Split large product lists if needed

---

## Success Criteria

✅ Agent can discover available products via `get_available_products()`  
✅ Agent receives context-aware guidance after navigating to category pages  
✅ Agent can navigate to specific product detail pages using provided paths  
✅ Detail pages load and display full product information  
✅ Both hospital and extras products supported  
✅ All paths pre-constructed and ready to use  

---

## Notes

- **Path construction formula:** `/{cover_type}-cover/{slugify(product_name)}`
- **Slugify rules:** Lowercase, replace non-alphanumeric with hyphens, trim edge hyphens (existing utility)
- **Product data:** Loaded from JSON files (`bupa_hospital_cover_products.json`, `bupa_extras_cover_products.json`)
- **Design principle:** Keep tools focused and single-purpose; let the event system handle routing

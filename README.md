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
- **AI Agent Integration** — vendor-agnostic event-based system for external LLM/AI agents to trigger in-app navigation and product discovery via tool calling
- **Dynamic Product Navigation** — AI agents can discover available insurance products and navigate to detail pages with context-aware guidance
- **Agent-Driven Product Scrolling** — AI agents can scroll the product carousel to specific products with persistent visual highlight (orange ribbon) for user attention

## AI Agent Integration

### Integration Architecture: ElevenLabs Tool Calling → Custom Events

The website uses a bridge pattern to connect ElevenLabs Convai agent tool calls to in-app UI behaviors via a custom event system. This decouples the agent interface from application logic, enabling seamless integration while maintaining vendor agnosticism.

#### How ElevenLabs Tool Calling Works

ElevenLabs Convai agents can call **tools** (functions) during conversations. When an agent calls a tool, the corresponding handler function you've registered in the widget is invoked. This allows the agent to interact with your application's UI and state.

#### Custom Event Bridge Pattern

Instead of directly modifying the DOM or calling React methods, our `ElevenLabsWidget` uses a **custom event bridge** to communicate with the application:

**Flow:**

```
ElevenLabs Agent Tool Call
    ↓
ElevenLabsWidget handler receives call
    ↓
Dispatches CustomEvent('app:action-name')
    ↓
AppEventListener listens for event
    ↓
Executes actual UI behavior
    ↓
Returns response to agent
```

**Why this pattern?**

1. **Vendor-agnostic** — The UI logic (AppEventListener) doesn't know about ElevenLabs. Swap in a different AI provider by replacing just the widget.
2. **Extensible** — New tools can be added to ElevenLabs without changing the event system or UI components.
3. **Testable** — Events can be dispatched directly in tests without needing the widget or agent.
4. **Decoupled** — The widget is a thin translation layer; the real logic lives in the application event handlers.

#### Example: Scroll-to-Product Integration

Here's how a single agent tool call flows through the system:

1. **Agent prompts user:** "Which product would you like to see?"
2. **User responds:** "Show me the Gold plan"
3. **Agent calls tool:** `scroll_to_product({ product_name: 'Gold Comprehensive Hospital' })`
4. **ElevenLabsWidget handler** receives the call and directly invokes:
   ```javascript
   window.scrollToProduct('Gold Comprehensive Hospital')
   ```
5. **ProductCarousel** (which registered the function) receives the call:
   - Finds the product card matching that name
   - Scrolls the carousel to center it
   - Adds the `highlight` class to the product card
6. **CSS rule** makes the orange highlight ribbon visible
7. **Highlight persists** until the user scrolls to a different product (which removes and re-applies the class)
8. **ElevenLabsWidget returns success** to the agent
9. **Agent confirms** to user: "I've scrolled to the Gold plan so you can see the details."

#### Implementing New Tools

To add a new ElevenLabs tool, define the handler in `ElevenLabsWidget.tsx` and add it to `event.detail.config.clientTools`. Each tool should:

1. Accept parameters from the agent call
2. Execute the necessary action (directly or via event dispatch)
3. Return a JSON response to the agent with status and message

See `src/components/layout/ElevenLabsWidget.tsx` for reference implementations of `navigate_to_page`, `get_available_products`, and `scroll_to_product`.

The system includes a vendor-agnostic event system that allows external AI agents (via tool calling) to trigger in-app actions. This is implemented through two complementary components:

### ElevenLabsWidget (`src/components/layout/ElevenLabsWidget.tsx`)

The ElevenLabsWidget provides the interface between an external LLM (in this case, ElevenLabs Convai agent) and the application. It exposes a `navigate_to_page` function that the LLM can call via its tool-calling mechanism:

```typescript
navigate_to_page: async ({ page }: { page: string }) => {
  // Dispatches an app:navigate event
  // Returns success/error response to the LLM
}
```

The widget is mounted globally in the root layout, so it's available on every page.

### AppEventListener (`src/components/layout/AppEventListener.tsx`)

The AppEventListener is a client-side component that decouples the tool-calling interface from the actual navigation logic. It listens for application-level events and executes the corresponding actions:

- **Event name:** `app:navigate`
- **Payload:** `{ detail: { path: string } }`
- **Action:** Calls `router.push(path)` to navigate the application

**Why separate components?**

By separating the tool interface (ElevenLabsWidget) from the action handler (AppEventListener), the system remains:
- **Vendor-agnostic** — Replace the widget with any other AI provider; AppEventListener doesn't change
- **Extensible** — New action types (`app:log`, `app:track`) can be added without modifying existing components
- **Testable** — Events can be dispatched directly without needing the widget

### How It Works

1. **LLM Agent** calls `navigate_to_page({ page: '/hospital-cover' })` via tool calling
2. **ElevenLabsWidget** receives the call and dispatches a `CustomEvent('app:navigate', { detail: { path: '/hospital-cover' } })`
3. **AppEventListener** hears the event and calls `router.push('/hospital-cover')`
4. **Next.js Router** navigates the application to the target page
5. **ElevenLabsWidget** returns a success response to the LLM with navigation confirmation

### Stage 2: Product Discovery and Dynamic Navigation

The system now supports product discovery and detail page navigation for AI agents.

#### New Tool: `get_available_products()`

The LLM can now call `get_available_products()` to discover all available hospital and extras insurance products:

```typescript
get_available_products: async () => {
  // Dispatches app:get-products event
  // Listens for app:products-ready response
  // Returns product list with full details and paths
}
```

**Response format:**
```json
{
  "status": "success",
  "message": "Here are all available insurance plans...",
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
        // ... all services ...
      ]
    }
    // ... more products ...
  ]
}
```

#### Enhanced Navigation Guidance

When the LLM navigates to a product category page (`/hospital-cover` or `/extras-cover`), the `navigate_to_page` response now includes context-aware guidance:

```json
{
  "status": "success",
  "current_path": "/hospital-cover",
  "page_title": "Insurance Plans",
  "message": "Navigated to /hospital-cover. Call get_available_products() to see available plans.",
  "suggested_next_action": "get_available_products"
}
```

This guides the LLM agent on what to do next without requiring explicit prompting.

#### Event-Driven Architecture for Product Discovery

The product discovery system uses event-driven communication:

1. **LLM Agent** calls `get_available_products()` via tool calling
2. **ElevenLabsWidget** dispatches `CustomEvent('app:get-products')`
3. **AppEventListener** receives the event, fetches products via `getProductsForAgent()` helper
4. **AppEventListener** dispatches `CustomEvent('app:products-ready', { detail: { products } })`
5. **ElevenLabsWidget** receives the response and returns products to the LLM
6. **LLM Agent** presents product options to the user, then calls `navigate_to_page()` with the selected product's path

#### Product Helper Function

A new `getProductsForAgent()` utility function in `src/lib/products.ts` formats all products for LLM consumption:

```typescript
export function getProductsForAgent(): ProductForAgent[] {
  // Returns combined list of hospital and extras products
  // Each with: name, type, price, excess, path, and full service details
}
```

This centralizes the logic for preparing product data for external consumption, ensuring consistent formatting across the application.

#### Detail Page Navigation

Detail pages are now fully navigable via the event system. The LLM can:
1. Call `get_available_products()` to see available options
2. Call `navigate_to_page(product.path)` to navigate to detail pages like `/hospital-cover/gold-comprehensive-hospital`
3. The detail page loads with full product information, including all covered services with their status

### OpenAI Realtime Voice Agent Integration

The website includes a second voice integration: the **OpenAI Realtime Voice Agent**, a floating voice chat widget that uses the OpenAI Realtime API for near-real-time conversation over WebRTC.

#### OpenAIRealTimeVoiceAgent Component

Located at `src/components/layout/OpenAIRealTimeVoiceAgent.tsx`, this component provides:

- **Floating widget** — near-black/amber UI with a floating voice icon
- **Collapsible chat panel** — expands to show conversation transcript and text input
- **Real-time voice conversation** — bidirectional audio via WebRTC
- **Transcript display** — shows user and assistant messages during conversation
- **Status indicators** — displays connection state and activity status
- **Environment-gated** — can be independently enabled/disabled via the `ENABLE_OPENAI_VOICE_AGENT` flag

#### Required Environment Variables

To enable the OpenAI Realtime Voice Agent, configure these in `.env.local`:

```env
OPENAI_API_KEY=sk-...                           # Your OpenAI API key
OPENAI_REALTIME_MODEL=gpt-4o-realtime-preview   # Model identifier for Realtime API
ENABLE_OPENAI_VOICE_AGENT=true                  # Feature flag to enable/disable the widget
```

#### Enabling/Disabling Voice Agents

Both voice integrations can be controlled independently via environment flags:

| Widget | Environment Variable | Status |
|---|---|---|
| ElevenLabs Convai | `ENABLE_ELEVENLABS_VOICE_AGENT` | Existing integration |
| OpenAI Realtime | `ENABLE_OPENAI_VOICE_AGENT` | New integration |

Set either or both flags to `true` to enable the corresponding widget.

#### WebRTC and Microphone Permissions

The OpenAI Realtime Voice Agent uses **WebRTC** for real-time audio streaming. Users will be prompted to grant **microphone permission** when the widget is first accessed. The browser handles permission management; permissions can be modified in browser settings.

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

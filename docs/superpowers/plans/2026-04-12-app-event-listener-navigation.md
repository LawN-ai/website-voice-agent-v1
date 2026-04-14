# App Event Listener Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable the ElevenLabsWidget to trigger actual Next.js navigation when the LLM calls the `navigate_to_page` function via tool calling.

**Architecture:** A vendor-agnostic event-based system where the widget dispatches `app:navigate` custom events, and a new AppEventListener component in the root layout receives these events and triggers router navigation. This pattern is extensible for future action types.

**Tech Stack:** Next.js (app router), TypeScript, React hooks (`useRouter`, `useEffect`)

---

## Task 1: Create AppEventListener Component

**Files:**
- Create: `src/components/layout/AppEventListener.tsx`

- [ ] **Step 1: Write the component with event listener**

Create `src/components/layout/AppEventListener.tsx`:

```typescript
'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export function AppEventListener() {
  const router = useRouter()

  useEffect(() => {
    const handleNavigate = (event: Event) => {
      const customEvent = event as CustomEvent
      const { path } = customEvent.detail

      if (path && typeof path === 'string') {
        router.push(path)
      }
    }

    window.addEventListener('app:navigate', handleNavigate)

    return () => {
      window.removeEventListener('app:navigate', handleNavigate)
    }
  }, [router])

  return null
}
```

**Key points:**
- Client component (`'use client'`)
- Uses `useRouter()` from `next/navigation` (not `next/router`)
- Listens for `app:navigate` event on `window`
- Extracts `path` from event detail and calls `router.push()`
- Cleans up event listener in useEffect cleanup
- Returns `null` (no UI output needed)
- Validates that path is a string before navigating

- [ ] **Step 2: Add data-component attribute**

Update the component to include the `data-component` attribute per your coding conventions:

```typescript
'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export function AppEventListener() {
  const router = useRouter()

  useEffect(() => {
    const handleNavigate = (event: Event) => {
      const customEvent = event as CustomEvent
      const { path } = customEvent.detail

      if (path && typeof path === 'string') {
        router.push(path)
      }
    }

    window.addEventListener('app:navigate', handleNavigate)

    return () => {
      window.removeEventListener('app:navigate', handleNavigate)
    }
  }, [router])

  return <div data-component="appEventListener" style={{ display: 'none' }} />
}
```

**Why:** Your convention requires `data-component="appEventListener"` for element identification. The div is hidden with `display: none` since the component doesn't render visible UI.

- [ ] **Step 3: Commit the new component**

```bash
git add src/components/layout/AppEventListener.tsx
git commit -m "feat: create AppEventListener component for app:navigate events"
```

---

## Task 2: Update ElevenLabsWidget to Dispatch Event

**Files:**
- Modify: `src/components/layout/ElevenLabsWidget.tsx:17-36`

- [ ] **Step 1: Replace navigate_to_page implementation**

Update the `navigate_to_page` function inside the `clientTools` object to dispatch the event:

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
  } catch (error) {
    return JSON.stringify({
      status: "error",
      message: `Failed to navigate to ${page}. An unexpected error occurred.`
    })
  }
}
```

**Key points:**
- Keep the function name `navigate_to_page` (it's the LLM tool contract)
- Dispatch `CustomEvent('app:navigate', { detail: { path: page } })`
- Return success response immediately (prototype approach)
- Include error handling for unexpected failures

- [ ] **Step 2: Verify the full function looks correct**

The complete `handleCall` function in the ElevenLabsWidget should now look like:

```typescript
const handleCall = (event: any) => {
  console.log('Widget call starting, injecting tools...');
  
  event.detail.config.clientTools = {
    navigate_to_page: async ({ page }: { page: string }) => {
      try {
        window.dispatchEvent(
          new CustomEvent('app:navigate', {
            detail: { path: page }
          })
        )

        return JSON.stringify({
          status: "success",
          current_path: page,
          page_title: 'Navigation Page',
          message: `Navigated to ${page} successfully.`
        })
      } catch (error) {
        return JSON.stringify({
          status: "error",
          message: `Failed to navigate to ${page}. An unexpected error occurred.`
        })
      }
    },
  };
};
```

- [ ] **Step 3: Commit the changes**

```bash
git add src/components/layout/ElevenLabsWidget.tsx
git commit -m "feat: dispatch app:navigate event from navigate_to_page function"
```

---

## Task 3: Add AppEventListener to Root Layout

**Files:**
- Modify: `src/app/layout.tsx:1-38`

- [ ] **Step 1: Import AppEventListener**

Add the import at the top of `src/app/layout.tsx`:

```typescript
import { AppEventListener } from '@/components/layout/AppEventListener'
```

The full import section should now be:

```typescript
import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import './globals.css'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { AppEventListener } from '@/components/layout/AppEventListener'
import { ElevenLabsWidget } from '@/components/layout/ElevenLabsWidget'
```

- [ ] **Step 2: Add AppEventListener component to layout**

Add `<AppEventListener />` after the `<ElevenLabsWidget />` in the body:

```typescript
export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <Navbar />
        <main id="main-content" tabIndex={-1} className="flex-1">
          {children}
        </main>
        <Footer />
        <ElevenLabsWidget />
        <AppEventListener />
      </body>
    </html>
  )
}
```

- [ ] **Step 3: Commit the layout update**

```bash
git add src/app/layout.tsx
git commit -m "feat: add AppEventListener to root layout"
```

---

## Task 4: Manual Testing

**Files:**
- No files to modify

- [ ] **Step 1: Start the development server**

```bash
npm run dev
```

Expected output should include: `ready on http://localhost:3000`

- [ ] **Step 2: Open the app in browser**

Navigate to `http://localhost:3000` in your browser and open DevTools (F12).

- [ ] **Step 3: Test event dispatch manually**

In the browser console, manually dispatch the event:

```javascript
window.dispatchEvent(
  new CustomEvent('app:navigate', {
    detail: { path: '/hospital-cover' }
  })
)
```

Expected result: The page should navigate to `/hospital-cover` (you should see the URL change).

- [ ] **Step 4: Verify the page loads correctly**

Once on `/hospital-cover`, verify:
- Page content loads without errors
- No console errors appear
- URL shows `/hospital-cover`

- [ ] **Step 5: Test navigation back to home**

Dispatch the event again for home page:

```javascript
window.dispatchEvent(
  new CustomEvent('app:navigate', {
    detail: { path: '/' }
  })
)
```

Expected result: Navigate back to home page.

- [ ] **Step 6: Test with extras-cover route**

Dispatch:

```javascript
window.dispatchEvent(
  new CustomEvent('app:navigate', {
    detail: { path: '/extras-cover' }
  })
)
```

Expected result: Navigate to `/extras-cover` page.

- [ ] **Step 7: Manual testing complete**

No commit needed for manual testing steps.

---

## Task 5: Update Changelog

**Files:**
- Modify: `changelog.md`

- [ ] **Step 1: Check if changelog exists and has today's date**

Read `changelog.md` and check if it has a `12-APR-2026` header.

If it doesn't exist, create it at the project root.

- [ ] **Step 2: Add entry to changelog**

Add the following entry under the `12-APR-2026` header:

```markdown
12-APR-2026
- Implemented app event listener system for navigation - added AppEventListener component that listens for app:navigate events and triggers router.push() for vendor-agnostic navigation control
```

If the header already exists, add this as a new bullet point under it.

- [ ] **Step 3: Commit changelog**

```bash
git add changelog.md
git commit -m "chore: update changelog for app event listener implementation"
```

---

## Summary

**What was built:**
1. ✅ AppEventListener component that listens for `app:navigate` events
2. ✅ ElevenLabsWidget updated to dispatch events instead of just logging
3. ✅ Root layout updated to include the listener
4. ✅ Manual testing verified navigation works
5. ✅ Changelog updated

**Architecture achieved:**
- Vendor-agnostic event system (`app:<action>` pattern)
- Decoupled navigation trigger from router logic
- Extensible for future action types (`app:log`, `app:track`, etc.)
- Clean component boundaries with no global state

**Next steps:**
- Stage 2: Implement detail page navigation with dynamic slugs
- Production: Replace immediate success response with state-based confirmation

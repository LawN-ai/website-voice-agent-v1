# App Event Listener Navigation Design

**Date:** 2026-04-12  
**Status:** Approved  
**Scope:** Stage 1 prototype - simple path navigation

---

## Overview

Implement a vendor-agnostic event-based system to allow the ElevenLabsWidget (and other sources) to trigger application-level actions like navigation. This design uses custom DOM events with a central listener component that can be extended to handle multiple action types in the future.

---

## Problem Statement

The ElevenLabsWidget has a `navigate_to_page` function that the LLM calls via tool calling. Currently, this function only logs and returns a mock response. We need to implement actual Next.js navigation when the LLM requests it.

**Constraints:**
- Keep the prototype simple (no new state management libraries)
- Make it vendor-agnostic (not tied to ElevenLabs specifically)
- Support future expansion to other action types (`app:log`, `app:track`, etc.)
- LLM agent handles all feedback to the user via response payloads

---

## Architecture

### Event Flow

```
LLM Agent
  ↓
Calls navigate_to_page({ page: '/hospital-cover' })
  ↓
ElevenLabsWidget dispatches window event: CustomEvent('app:navigate', { detail: { path: '/hospital-cover' } })
  ↓
Returns success response to LLM immediately
  ↓
AppEventListener hears the event
  ↓
Calls router.push(path) for actual navigation
```

### Event Pattern

All application events follow the pattern `app:<action>`:
- `app:navigate` - Trigger page navigation
- `app:log` - (future) Log to external service
- `app:track` - (future) Track analytics events

Each event is separate, making the system extensible and keeping concerns isolated.

---

## Implementation Details

### Event Structure: `app:navigate`

**Dispatch:**
```typescript
window.dispatchEvent(
  new CustomEvent('app:navigate', { 
    detail: { path: string } 
  })
);
```

**Payload:**
- `path` (string): The route to navigate to (e.g., `/hospital-cover`, `/extras-cover`)

**Sources:** Can be dispatched from:
- ElevenLabsWidget (LLM tool calling)
- App code itself (future)
- Other LLM solutions (stage 2)

---

## Files

### 1. Create `src/components/layout/AppEventListener.tsx` (NEW)

Client component that listens for all app-level events and routes them to handlers.

**Key points:**
- Use `useRouter()` hook from `next/navigation`
- Mount in root layout (global scope)
- Listen for `app:navigate` event
- Call `router.push()` with the path from event detail

### 2. Update `src/components/layout/ElevenLabsWidget.tsx`

Modify the `navigate_to_page` function to dispatch the event instead of logging.

**Keep function signature unchanged:** `navigate_to_page` is the contract with the LLM tool calling system.

**Changes:**
- Inside `navigate_to_page`, dispatch `window.dispatchEvent(new CustomEvent('app:navigate', ...))`
- Return success response immediately (prototype approach)

### 3. Update `src/app/layout.tsx`

Add the AppEventListener component to the root layout.

**Changes:**
- Import `AppEventListener`
- Add `<AppEventListener />` after the ElevenLabsWidget

---

## Prototype Assumptions

**Not waiting for confirmation:**  
The widget returns success to the LLM immediately after dispatching the event, without waiting for the navigation to complete. This is acceptable for a prototype because:
1. The LLM's system prompt has guardrails to prevent invalid paths
2. Invalid paths result in Next.js 404 pages (acceptable fallback)
3. LLM handles all user feedback via response payloads

**Production approach:**  
A production version would use state management (Context, Zustand) to:
- Wait for navigation confirmation before returning response
- Handle navigation errors reliably
- Track navigation state across the app

---

## Future Considerations

### Stage 2: Dynamic Routes (Detail Pages)

When implementing detail page navigation (`/hospital-cover/[slug]`), the design will need:
- A way for the LLM to discover available slugs (separate feature)
- Extended event payload to include slug parameter

The event pattern can accommodate this without structural changes.

### Extending to Other Action Types

To add new action types (logging, analytics, etc.):
1. Create new event name (e.g., `app:log`)
2. Add listener in AppEventListener for the new event
3. Add handler logic in the same component

No refactoring needed—existing navigation listener and new listeners coexist.

---

## Success Criteria

- [x] ElevenLabsWidget dispatches `app:navigate` event when LLM calls `navigate_to_page`
- [x] AppEventListener receives the event and calls `router.push()`
- [x] User is navigated to the correct page
- [x] LLM receives success response
- [x] System is vendor-agnostic and extensible
- [ ] (Implementation) All pages render correctly after navigation


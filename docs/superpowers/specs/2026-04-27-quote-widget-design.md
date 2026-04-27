# Quote Widget — Design Spec

> Date: 27-Apr-2026
> Inspired by: Bupa "Confirm Your Details" quote widget (`bupa-quote-widget-spec.md`)

---

## 1. Overview

A slide-in panel (Sheet) that collects user details to determine which cover page to navigate to. Triggered by an "Update quote" button on the `/hospital-cover` and `/extras-cover` pages.

The form is **config-driven** — field definitions, visibility rules, option sets, and routing rules are declared in JSON files passed as props. The component contains no hardcoded field logic.

On submit, the panel navigates to `/hospital-cover` or `/extras-cover` based on the selected cover type. Other cover type selections do nothing for now.

---

## 2. File Structure

```
src/
  components/
    QuoteWidget/
      index.tsx              — Sheet trigger + panel shell
      QuoteForm.tsx          — renders visible fields + submit button
      FieldRenderer.tsx      — maps field.type → input component
      useQuoteForm.ts        — hook: state, visibility, resets, validation
      types.ts               — TypeScript types for config schema
  data/
    quoteFormConfig.json     — field definitions (passed as prop)
    quoteRoutingConfig.json  — coverType → route mapping
```

---

## 3. Config Schema

### TypeScript types (`QuoteWidget/types.ts`)

```ts
interface OptionItem {
  label: string
  value: string
}

interface ConditionalOptions {
  when?: Record<string, string[]>  // AND of ORs — omit for default fallback
  options: OptionItem[]
}

type ShowWhen = Record<string, string[]>  // AND of ORs

interface FieldConfig {
  id:            string
  type:          'select' | 'date' | 'radio'
  label:         string
  required:      boolean
  showWhen?:     ShowWhen               // omit = always visible
  options?:      OptionItem[]           // static options
  optionsWhen?:  ConditionalOptions[]   // dynamic options, first match wins
  defaultValue?: string                 // pre-selected value (e.g. "no" for child21Radio)
}

type QuoteFormConfig = FieldConfig[]

type QuoteRoutingConfig = Record<string, string>
// e.g. { "hospital_only": "/hospital-cover", "extras_only": "/extras-cover" }
```

### Rules
- `showWhen` conditions are AND of ORs: `{ coverFor: ["couples","families"] }` means coverFor must be one of those values
- `optionsWhen` is evaluated top-down; first entry whose `when` matches wins; an entry with no `when` is the default fallback
- **`resetWhen` does not exist** — the engine derives resets automatically from the dependency graph built from `showWhen` and `optionsWhen`
- **`hideWhen` does not exist** — use `showWhen` only. No `showWhen` = always visible
- Array order in the JSON = render order in the form

---

## 4. Field Inventory

All 12 fields, in render order:

| # | id | type | showWhen | notes |
|---|---|---|---|---|
| 1 | `residency` | select | always | |
| 2 | `coverFor` | select | always | |
| 3 | `dob` | date | always | |
| 4 | `partnerDob` | date | coverFor = couples, families | |
| 5 | `child21Radio` | radio | coverFor = families, single_parents | `defaultValue: "no"` |
| 6 | `state` | select | always | |
| 7 | `incomeBracket` | select | residency = resident, permanent | |
| 8 | `visaType` | select | residency = ovc | |
| 9 | `visaClass` | select | residency = oshc | |
| 10 | `durationOfStay` | select | residency = oshc | |
| 11 | `countryOfCitizenship` | select | residency = ovc, oshc | ~10 example countries |
| 12 | `coverType` | select | residency = resident, permanent, ovc | |

### Dynamic options

**`incomeBracket`** — options depend on `coverFor`:
- Singles / Couples → `$101,000 or less`, `$101,001 to $118,000`, `$118,001 to $158,000`, `$158,001 or more`, `Don't apply rebate`
- Families / Single parents → `$202,000 or less`, `$202,001 to $236,000`, `$236,001 to $316,000`, `$316,001 or more`, `Don't apply rebate`
- Default fallback (coverFor not yet selected) → show Singles/Couples thresholds. Field still starts empty — user must select a value.

**`coverType`** — options depend on `residency` and `child21Radio`:
- residency = ovc → Hospital only, Hospital and Extras
- residency = resident/permanent + child21Radio = yes → Hospital only, Extras only, Packages, Hospital and Extras
- default (resident/permanent + child21Radio = no) → Hospital only, Extras only, Packages, Ambulance, Hospital and Extras

**`countryOfCitizenship`** — prototype uses ~10 example countries (not the full UN list)

**`durationOfStay`** — prototype uses a handful of values: 1, 3, 6, 12, 24 months

### Dependency graph (auto-derived by engine)

```
residency    → incomeBracket, visaType, visaClass, durationOfStay,
               countryOfCitizenship, coverType
coverFor     → partnerDob, child21Radio, incomeBracket
child21Radio → coverType
```

---

## 5. `useQuoteForm` Hook

### Signature

```ts
function useQuoteForm(
  config: QuoteFormConfig,
  routingConfig: QuoteRoutingConfig
): {
  visibleFields:   FieldConfig[]
  values:          Record<string, string>
  errors:          Record<string, string>
  getOptions:      (fieldId: string) => OptionItem[]
  isSubmitEnabled: boolean
  handleChange:    (fieldId: string, value: string) => void
  handleBlur:      (fieldId: string) => void
  handleSubmit:    () => void
}
```

### Behaviour

**`handleChange(fieldId, value)`**
1. Update `values[fieldId]`
2. Look up dependency graph → find all fields that depend on `fieldId`
3. Reset each dependent field to its `defaultValue` or `""`
4. Clear errors for reset fields
5. Re-evaluate `visibleFields`

**`handleBlur(fieldId)`** — date fields only
1. If `field.type !== "date"` → do nothing
2. Validate against DOB rules (see Section 6)
3. Set or clear `errors[fieldId]`

**`handleSubmit()`**
1. Look up `values["coverType"]` in `routingConfig`
2. If route found → `router.push(route)`
3. If not found → do nothing

**`isSubmitEnabled`**
```ts
visibleFields
  .filter(f => f.required)
  .every(f => values[f.id] !== "" && !errors[f.id])
```

---

## 6. Validation

Applies to `dob` and `partnerDob`. Fires **on blur only**.

| Scenario | Error message |
|---|---|
| Wrong format or invalid calendar date | `Please enter the DOB in correct format "DD/MM/YYYY"` |
| Age outside 17–120 | `You must be between 17 to 120 years old to manage this cover` |
| Valid | *(no error)* |

- Format must match `DD/MM/YYYY`
- Calendar date must be valid (e.g. `31/02` fails)
- Valid age: 17 to 120 years inclusive
- Error renders in a `role="alert"` element adjacent to the input
- A field with an active error disables the submit button

---

## 7. Component Responsibilities

### `QuoteWidget` (`index.tsx`)
- Owns Sheet open/close state
- Renders the **"Update quote"** trigger button on the page
- Passes `config` and `routingConfig` to `QuoteForm`

### `QuoteForm`
- Calls `useQuoteForm(config, routingConfig)`
- Renders panel header (title: always **"Confirm details"**)
- Loops over `visibleFields` and renders each via `FieldRenderer`
- Renders submit button (label: always **"Update quote"**)
- Submit button disabled when `!isSubmitEnabled`

### `FieldRenderer`
- Pure presentational — no logic
- Maps `field.type` → select, text input, or radio group
- Renders label, input, and error message (`role="alert"`)

---

## 8. Routing Config

```json
{
  "hospital_only": "/hospital-cover",
  "extras_only":   "/extras-cover"
}
```

All other `coverType` values → `handleSubmit` does nothing. Future routes can be added here without touching component code.

---

## 9. Placement

The `QuoteWidget` trigger button ("Update quote") is placed in the hero section of:
- `src/app/hospital-cover/page.tsx`
- `src/app/extras-cover/page.tsx`

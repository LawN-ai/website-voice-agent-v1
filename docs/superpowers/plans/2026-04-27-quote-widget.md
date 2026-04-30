# Quote Widget Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a config-driven slide-in quote widget that collects user details and navigates to the correct cover page on submit.

**Architecture:** A JSON config file drives all field definitions, visibility rules, and option sets. A `useQuoteForm` hook interprets the config to manage state, derive visible fields, auto-reset dependents, validate DOB fields, and handle navigation. Three components — `QuoteWidget`, `QuoteForm`, `FieldRenderer` — render the Sheet panel with no embedded logic.

**Tech Stack:** Next.js App Router, React, TypeScript, Tailwind CSS, `@base-ui/react/dialog` (via existing `Sheet` component), Jest + `@testing-library/react`

---

## File Map

| Action | Path | Responsibility |
|---|---|---|
| Create | `src/components/QuoteWidget/types.ts` | TypeScript interfaces for config schema |
| Create | `src/data/quoteFormConfig.json` | All 12 field definitions |
| Create | `src/data/quoteRoutingConfig.json` | coverType → route mapping |
| Create | `src/components/QuoteWidget/useQuoteForm.ts` | Hook: state, visibility, resets, validation, submit |
| Create | `src/components/QuoteWidget/useQuoteForm.test.ts` | Full hook test suite |
| Create | `src/components/QuoteWidget/FieldRenderer.tsx` | Maps field.type → input element |
| Create | `src/components/QuoteWidget/QuoteForm.tsx` | Renders visible fields + submit button |
| Create | `src/components/QuoteWidget/index.tsx` | Sheet wrapper + trigger button |
| Modify | `src/app/hospital-cover/page.tsx` | Add QuoteWidget to hero |
| Modify | `src/app/extras-cover/page.tsx` | Add QuoteWidget to hero |

---

## Task 1: TypeScript Types

**Files:**
- Create: `src/components/QuoteWidget/types.ts`

- [ ] **Step 1: Create the types file**

```ts
export interface OptionItem {
  label: string
  value: string
}

export interface ConditionalOptions {
  when?: Record<string, string[]>
  options: OptionItem[]
}

export type ShowWhen = Record<string, string[]>

export interface FieldConfig {
  id: string
  type: 'select' | 'date' | 'radio'
  label: string
  required: boolean
  showWhen?: ShowWhen
  options?: OptionItem[]
  optionsWhen?: ConditionalOptions[]
  defaultValue?: string
}

export type QuoteFormConfig = FieldConfig[]

export type QuoteRoutingConfig = Record<string, string>
```

- [ ] **Step 2: Commit**

```bash
git add src/components/QuoteWidget/types.ts
git commit -m "feat: add QuoteWidget TypeScript types"
```

---

## Task 2: JSON Data Files

**Files:**
- Create: `src/data/quoteFormConfig.json`
- Create: `src/data/quoteRoutingConfig.json`

- [ ] **Step 1: Create `src/data/quoteFormConfig.json`**

```json
[
  {
    "id": "residency",
    "type": "select",
    "label": "Please select your residency status",
    "required": true,
    "options": [
      { "label": "Citizen", "value": "resident" },
      { "label": "I've applied for or have permanent residency", "value": "permanent" },
      { "label": "Overseas visitor", "value": "ovc" },
      { "label": "Overseas student", "value": "oshc" }
    ]
  },
  {
    "id": "coverFor",
    "type": "select",
    "label": "Please select who the cover is for",
    "required": true,
    "options": [
      { "label": "Singles", "value": "singles" },
      { "label": "Couples", "value": "couples" },
      { "label": "Families", "value": "families" },
      { "label": "Single parents", "value": "single_parents" }
    ]
  },
  {
    "id": "dob",
    "type": "date",
    "label": "Please enter your date of birth (DD/MM/YYYY)",
    "required": true
  },
  {
    "id": "partnerDob",
    "type": "date",
    "label": "Enter your partner's date of birth (DD/MM/YYYY)",
    "required": true,
    "showWhen": { "coverFor": ["couples", "families"] }
  },
  {
    "id": "child21Radio",
    "type": "radio",
    "label": "Do you have a child who is between 21–32 and is not a full-time student?",
    "required": true,
    "showWhen": { "coverFor": ["families", "single_parents"] },
    "defaultValue": "no",
    "options": [
      { "label": "No", "value": "no" },
      { "label": "Yes", "value": "yes" }
    ]
  },
  {
    "id": "state",
    "type": "select",
    "label": "Select your state",
    "required": true,
    "options": [
      { "label": "ACT", "value": "ACT" },
      { "label": "NSW", "value": "NSW" },
      { "label": "NT", "value": "NT" },
      { "label": "QLD", "value": "QLD" },
      { "label": "SA", "value": "SA" },
      { "label": "TAS", "value": "TAS" },
      { "label": "VIC", "value": "VIC" },
      { "label": "WA", "value": "WA" }
    ]
  },
  {
    "id": "incomeBracket",
    "type": "select",
    "label": "Select your income bracket",
    "required": true,
    "showWhen": { "residency": ["resident", "permanent"] },
    "optionsWhen": [
      {
        "when": { "coverFor": ["families", "single_parents"] },
        "options": [
          { "label": "$202,000 or less", "value": "202k_or_less" },
          { "label": "$202,001 to $236,000", "value": "202k_to_236k" },
          { "label": "$236,001 to $316,000", "value": "236k_to_316k" },
          { "label": "$316,001 or more", "value": "316k_or_more" },
          { "label": "Don't apply rebate", "value": "no_rebate" }
        ]
      },
      {
        "options": [
          { "label": "$101,000 or less", "value": "101k_or_less" },
          { "label": "$101,001 to $118,000", "value": "101k_to_118k" },
          { "label": "$118,001 to $158,000", "value": "118k_to_158k" },
          { "label": "$158,001 or more", "value": "158k_or_more" },
          { "label": "Don't apply rebate", "value": "no_rebate" }
        ]
      }
    ]
  },
  {
    "id": "visaType",
    "type": "select",
    "label": "Select a visa type",
    "required": true,
    "showWhen": { "residency": ["ovc"] },
    "options": [
      { "label": "Working visa", "value": "working" },
      { "label": "Working holiday visa", "value": "working_holiday" },
      { "label": "Non-working visa", "value": "non_working" }
    ]
  },
  {
    "id": "visaClass",
    "type": "select",
    "label": "Select your visa class",
    "required": true,
    "showWhen": { "residency": ["oshc"] },
    "options": [
      { "label": "500 - Student Visa", "value": "500" },
      { "label": "570 - Independent ELICOS", "value": "570" },
      { "label": "571 - Schools", "value": "571" },
      { "label": "572 - Vocational education and training (VET)", "value": "572" },
      { "label": "573 - Higher Education", "value": "573" },
      { "label": "574 - Post graduate research", "value": "574" },
      { "label": "575 - Non-award", "value": "575" },
      { "label": "576 - AusAID or Defence sponsored", "value": "576" }
    ]
  },
  {
    "id": "durationOfStay",
    "type": "select",
    "label": "Select duration of stay",
    "required": true,
    "showWhen": { "residency": ["oshc"] },
    "options": [
      { "label": "1 month", "value": "1" },
      { "label": "3 months", "value": "3" },
      { "label": "6 months", "value": "6" },
      { "label": "12 months", "value": "12" },
      { "label": "24 months", "value": "24" }
    ]
  },
  {
    "id": "countryOfCitizenship",
    "type": "select",
    "label": "Select your country of citizenship",
    "required": true,
    "showWhen": { "residency": ["ovc", "oshc"] },
    "options": [
      { "label": "Australia", "value": "AU" },
      { "label": "Canada", "value": "CA" },
      { "label": "China", "value": "CN" },
      { "label": "Germany", "value": "DE" },
      { "label": "India", "value": "IN" },
      { "label": "Japan", "value": "JP" },
      { "label": "New Zealand", "value": "NZ" },
      { "label": "Singapore", "value": "SG" },
      { "label": "United Kingdom", "value": "GB" },
      { "label": "United States", "value": "US" }
    ]
  },
  {
    "id": "coverType",
    "type": "select",
    "label": "What type of cover are you after?",
    "required": true,
    "showWhen": { "residency": ["resident", "permanent", "ovc"] },
    "optionsWhen": [
      {
        "when": { "residency": ["ovc"] },
        "options": [
          { "label": "Hospital only", "value": "hospital_only" },
          { "label": "Hospital and Extras", "value": "hospital_and_extras" }
        ]
      },
      {
        "when": { "residency": ["resident", "permanent"], "child21Radio": ["yes"] },
        "options": [
          { "label": "Hospital only", "value": "hospital_only" },
          { "label": "Extras only", "value": "extras_only" },
          { "label": "Packages", "value": "packages" },
          { "label": "Hospital and Extras", "value": "hospital_and_extras" }
        ]
      },
      {
        "options": [
          { "label": "Hospital only", "value": "hospital_only" },
          { "label": "Extras only", "value": "extras_only" },
          { "label": "Packages", "value": "packages" },
          { "label": "Ambulance", "value": "ambulance" },
          { "label": "Hospital and Extras", "value": "hospital_and_extras" }
        ]
      }
    ]
  }
]
```

- [ ] **Step 2: Create `src/data/quoteRoutingConfig.json`**

```json
{
  "hospital_only": "/hospital-cover",
  "extras_only": "/extras-cover"
}
```

- [ ] **Step 3: Commit**

```bash
git add src/data/quoteFormConfig.json src/data/quoteRoutingConfig.json
git commit -m "feat: add quote widget JSON config files"
```

---

## Task 3: `useQuoteForm` Hook (TDD)

**Files:**
- Create: `src/components/QuoteWidget/useQuoteForm.test.ts`
- Create: `src/components/QuoteWidget/useQuoteForm.ts`

- [ ] **Step 1: Write the test file**

```ts
// src/components/QuoteWidget/useQuoteForm.test.ts
import { renderHook, act } from '@testing-library/react'
import { useQuoteForm } from './useQuoteForm'
import type { QuoteFormConfig, QuoteRoutingConfig } from './types'

const mockPush = jest.fn()
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}))

beforeEach(() => {
  mockPush.mockClear()
})

const CONFIG: QuoteFormConfig = [
  {
    id: 'residency',
    type: 'select',
    label: 'Residency',
    required: true,
    options: [
      { label: 'Citizen', value: 'resident' },
      { label: 'Overseas visitor', value: 'ovc' },
    ],
  },
  {
    id: 'coverFor',
    type: 'select',
    label: 'Cover For',
    required: true,
    options: [
      { label: 'Singles', value: 'singles' },
      { label: 'Couples', value: 'couples' },
    ],
  },
  {
    id: 'partnerDob',
    type: 'date',
    label: 'Partner DOB',
    required: true,
    showWhen: { coverFor: ['couples'] },
  },
  {
    id: 'child21Radio',
    type: 'radio',
    label: 'Child 21-32?',
    required: true,
    defaultValue: 'no',
    options: [
      { label: 'No', value: 'no' },
      { label: 'Yes', value: 'yes' },
    ],
  },
  {
    id: 'coverType',
    type: 'select',
    label: 'Cover Type',
    required: true,
    showWhen: { residency: ['resident', 'ovc'] },
    optionsWhen: [
      {
        when: { residency: ['ovc'] },
        options: [{ label: 'Hospital only', value: 'hospital_only' }],
      },
      {
        when: { residency: ['resident'], child21Radio: ['yes'] },
        options: [
          { label: 'Hospital only', value: 'hospital_only' },
          { label: 'Extras only', value: 'extras_only' },
        ],
      },
      {
        options: [
          { label: 'Hospital only', value: 'hospital_only' },
          { label: 'Extras only', value: 'extras_only' },
          { label: 'Ambulance', value: 'ambulance' },
        ],
      },
    ],
  },
]

const ROUTING: QuoteRoutingConfig = {
  hospital_only: '/hospital-cover',
  extras_only: '/extras-cover',
}

describe('initial state', () => {
  it('all values start empty except defaultValue fields', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    expect(result.current.values.residency).toBe('')
    expect(result.current.values.coverFor).toBe('')
    expect(result.current.values.partnerDob).toBe('')
    expect(result.current.values.child21Radio).toBe('no')
    expect(result.current.values.coverType).toBe('')
  })

  it('no errors on mount', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    expect(result.current.errors).toEqual({})
  })
})

describe('visibleFields', () => {
  it('shows always-visible fields on mount', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    const ids = result.current.visibleFields.map(f => f.id)
    expect(ids).toContain('residency')
    expect(ids).toContain('coverFor')
    expect(ids).toContain('child21Radio')
  })

  it('hides partnerDob when coverFor is not couples', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    const ids = result.current.visibleFields.map(f => f.id)
    expect(ids).not.toContain('partnerDob')
  })

  it('shows partnerDob when coverFor is couples', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('coverFor', 'couples') })
    const ids = result.current.visibleFields.map(f => f.id)
    expect(ids).toContain('partnerDob')
  })

  it('hides coverType when residency is not set', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    const ids = result.current.visibleFields.map(f => f.id)
    expect(ids).not.toContain('coverType')
  })

  it('shows coverType when residency is resident', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('residency', 'resident') })
    const ids = result.current.visibleFields.map(f => f.id)
    expect(ids).toContain('coverType')
  })
})

describe('handleChange — auto-resets dependents', () => {
  it('resets coverType when residency changes', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('residency', 'resident') })
    act(() => { result.current.handleChange('coverType', 'extras_only') })
    expect(result.current.values.coverType).toBe('extras_only')
    act(() => { result.current.handleChange('residency', 'ovc') })
    expect(result.current.values.coverType).toBe('')
  })

  it('resets partnerDob when coverFor changes', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('coverFor', 'couples') })
    act(() => { result.current.handleChange('partnerDob', '01/01/1990') })
    expect(result.current.values.partnerDob).toBe('01/01/1990')
    act(() => { result.current.handleChange('coverFor', 'singles') })
    expect(result.current.values.partnerDob).toBe('')
  })

  it('clears validation errors for reset fields', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('coverFor', 'couples') })
    act(() => { result.current.handleChange('partnerDob', 'bad') })
    act(() => { result.current.handleBlur('partnerDob') })
    expect(result.current.errors.partnerDob).toBeDefined()
    act(() => { result.current.handleChange('coverFor', 'singles') })
    expect(result.current.errors.partnerDob).toBeUndefined()
  })

  it('preserves defaultValue when resetting child21Radio', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('child21Radio', 'yes') })
    act(() => { result.current.handleChange('coverType', 'hospital_only') })
    // coverType depends on child21Radio — reset when child21Radio... wait
    // child21Radio resets coverType when it changes
    act(() => { result.current.handleChange('child21Radio', 'no') })
    expect(result.current.values.coverType).toBe('')
  })
})

describe('getOptions', () => {
  it('returns static options', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    expect(result.current.getOptions('residency')).toEqual([
      { label: 'Citizen', value: 'resident' },
      { label: 'Overseas visitor', value: 'ovc' },
    ])
  })

  it('returns ovc-specific options when residency is ovc', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('residency', 'ovc') })
    expect(result.current.getOptions('coverType')).toEqual([
      { label: 'Hospital only', value: 'hospital_only' },
    ])
  })

  it('returns restricted options when resident + child21Radio yes', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('residency', 'resident') })
    act(() => { result.current.handleChange('child21Radio', 'yes') })
    expect(result.current.getOptions('coverType')).toEqual([
      { label: 'Hospital only', value: 'hospital_only' },
      { label: 'Extras only', value: 'extras_only' },
    ])
  })

  it('returns default fallback options when no condition matches', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('residency', 'resident') })
    act(() => { result.current.handleChange('child21Radio', 'no') })
    expect(result.current.getOptions('coverType')).toEqual([
      { label: 'Hospital only', value: 'hospital_only' },
      { label: 'Extras only', value: 'extras_only' },
      { label: 'Ambulance', value: 'ambulance' },
    ])
  })

  it('returns empty array for field with no options', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    expect(result.current.getOptions('partnerDob')).toEqual([])
  })
})

describe('handleBlur — DOB validation', () => {
  it('does nothing for non-date fields', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleBlur('residency') })
    expect(result.current.errors.residency).toBeUndefined()
  })

  it('does nothing when date field is empty', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('coverFor', 'couples') })
    act(() => { result.current.handleBlur('partnerDob') })
    expect(result.current.errors.partnerDob).toBeUndefined()
  })

  it('sets format error for non-date text', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('coverFor', 'couples') })
    act(() => { result.current.handleChange('partnerDob', 'abc') })
    act(() => { result.current.handleBlur('partnerDob') })
    expect(result.current.errors.partnerDob).toBe('Please enter the DOB in correct format "DD/MM/YYYY"')
  })

  it('sets format error for wrong separator', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('coverFor', 'couples') })
    act(() => { result.current.handleChange('partnerDob', '1990-01-15') })
    act(() => { result.current.handleBlur('partnerDob') })
    expect(result.current.errors.partnerDob).toBe('Please enter the DOB in correct format "DD/MM/YYYY"')
  })

  it('sets format error for invalid calendar date', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('coverFor', 'couples') })
    act(() => { result.current.handleChange('partnerDob', '31/02/1990') })
    act(() => { result.current.handleBlur('partnerDob') })
    expect(result.current.errors.partnerDob).toBe('Please enter the DOB in correct format "DD/MM/YYYY"')
  })

  it('sets age error for age under 17', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    const d = new Date()
    d.setFullYear(d.getFullYear() - 10)
    const dob = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
    act(() => { result.current.handleChange('coverFor', 'couples') })
    act(() => { result.current.handleChange('partnerDob', dob) })
    act(() => { result.current.handleBlur('partnerDob') })
    expect(result.current.errors.partnerDob).toBe('You must be between 17 to 120 years old to manage this cover')
  })

  it('sets age error for age over 120', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('coverFor', 'couples') })
    act(() => { result.current.handleChange('partnerDob', '01/01/1900') })
    act(() => { result.current.handleBlur('partnerDob') })
    expect(result.current.errors.partnerDob).toBe('You must be between 17 to 120 years old to manage this cover')
  })

  it('clears error when corrected value is blurred', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('coverFor', 'couples') })
    act(() => { result.current.handleChange('partnerDob', 'abc') })
    act(() => { result.current.handleBlur('partnerDob') })
    expect(result.current.errors.partnerDob).toBeDefined()
    const d = new Date()
    d.setFullYear(d.getFullYear() - 30)
    const valid = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
    act(() => { result.current.handleChange('partnerDob', valid) })
    act(() => { result.current.handleBlur('partnerDob') })
    expect(result.current.errors.partnerDob).toBeUndefined()
  })
})

describe('isSubmitEnabled', () => {
  it('is false when required visible fields are empty', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    expect(result.current.isSubmitEnabled).toBe(false)
  })

  it('is true when all visible required fields have values and no errors', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('residency', 'resident') })
    act(() => { result.current.handleChange('coverFor', 'singles') })
    act(() => { result.current.handleChange('coverType', 'hospital_only') })
    expect(result.current.isSubmitEnabled).toBe(true)
  })

  it('is false when a visible field has a validation error', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('residency', 'resident') })
    act(() => { result.current.handleChange('coverFor', 'couples') })
    act(() => { result.current.handleChange('coverType', 'hospital_only') })
    act(() => { result.current.handleChange('partnerDob', 'bad') })
    act(() => { result.current.handleBlur('partnerDob') })
    expect(result.current.isSubmitEnabled).toBe(false)
  })

  it('excludes hidden fields from submit check', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    // partnerDob is hidden (coverFor = singles), so empty value doesn't block submit
    act(() => { result.current.handleChange('residency', 'resident') })
    act(() => { result.current.handleChange('coverFor', 'singles') })
    act(() => { result.current.handleChange('coverType', 'hospital_only') })
    expect(result.current.isSubmitEnabled).toBe(true)
  })
})

describe('handleSubmit', () => {
  it('navigates and returns true when coverType has a matching route', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('coverType', 'hospital_only') })
    let navigated!: boolean
    act(() => { navigated = result.current.handleSubmit() })
    expect(mockPush).toHaveBeenCalledWith('/hospital-cover')
    expect(navigated).toBe(true)
  })

  it('does not navigate and returns false when coverType has no matching route', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    act(() => { result.current.handleChange('coverType', 'ambulance') })
    let navigated!: boolean
    act(() => { navigated = result.current.handleSubmit() })
    expect(mockPush).not.toHaveBeenCalled()
    expect(navigated).toBe(false)
  })

  it('does not navigate and returns false when coverType is empty', () => {
    const { result } = renderHook(() => useQuoteForm(CONFIG, ROUTING))
    let navigated!: boolean
    act(() => { navigated = result.current.handleSubmit() })
    expect(mockPush).not.toHaveBeenCalled()
    expect(navigated).toBe(false)
  })
})
```

- [ ] **Step 2: Run tests — verify they all fail**

```bash
npx jest src/components/QuoteWidget/useQuoteForm.test.ts --no-coverage
```

Expected: All tests fail with "Cannot find module './useQuoteForm'"

- [ ] **Step 3: Create `src/components/QuoteWidget/useQuoteForm.ts`**

```ts
'use client'

import { useMemo, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import type { FieldConfig, OptionItem, QuoteFormConfig, QuoteRoutingConfig } from './types'

function buildDependencyGraph(config: QuoteFormConfig): Record<string, string[]> {
  const graph: Record<string, string[]> = {}
  for (const field of config) {
    const deps = new Set<string>()
    if (field.showWhen) {
      for (const dep of Object.keys(field.showWhen)) deps.add(dep)
    }
    if (field.optionsWhen) {
      for (const branch of field.optionsWhen) {
        if (branch.when) {
          for (const dep of Object.keys(branch.when)) deps.add(dep)
        }
      }
    }
    for (const dep of deps) {
      if (!graph[dep]) graph[dep] = []
      graph[dep].push(field.id)
    }
  }
  return graph
}

function evaluateCondition(condition: Record<string, string[]>, values: Record<string, string>): boolean {
  return Object.entries(condition).every(([fieldId, allowed]) =>
    allowed.includes(values[fieldId] ?? '')
  )
}

function resolveOptions(field: FieldConfig, values: Record<string, string>): OptionItem[] {
  if (field.options) return field.options
  if (!field.optionsWhen) return []
  for (const branch of field.optionsWhen) {
    if (!branch.when || evaluateCondition(branch.when, values)) return branch.options
  }
  return []
}

function validateDob(value: string): string | null {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value)) {
    return 'Please enter the DOB in correct format "DD/MM/YYYY"'
  }
  const [day, month, year] = value.split('/').map(Number)
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return 'Please enter the DOB in correct format "DD/MM/YYYY"'
  }
  const today = new Date()
  let age = today.getFullYear() - year
  const monthDiff = today.getMonth() - (month - 1)
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) age--
  if (age < 17 || age > 120) {
    return 'You must be between 17 to 120 years old to manage this cover'
  }
  return null
}

export function useQuoteForm(config: QuoteFormConfig, routingConfig: QuoteRoutingConfig) {
  const router = useRouter()

  const dependencyGraph = useMemo(() => buildDependencyGraph(config), [config])

  const initialValues = useMemo(() => {
    const vals: Record<string, string> = {}
    for (const field of config) vals[field.id] = field.defaultValue ?? ''
    return vals
  }, [config])

  const [values, setValues] = useState<Record<string, string>>(initialValues)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const visibleFields = useMemo(
    () => config.filter(f => !f.showWhen || evaluateCondition(f.showWhen, values)),
    [config, values]
  )

  const getOptions = useCallback(
    (fieldId: string): OptionItem[] => {
      const field = config.find(f => f.id === fieldId)
      return field ? resolveOptions(field, values) : []
    },
    [config, values]
  )

  const isSubmitEnabled = useMemo(
    () =>
      visibleFields
        .filter(f => f.required)
        .every(f => (values[f.id] ?? '') !== '' && !errors[f.id]),
    [visibleFields, values, errors]
  )

  const handleChange = useCallback(
    (fieldId: string, value: string) => {
      const dependents = dependencyGraph[fieldId] ?? []
      setValues(prev => {
        const next = { ...prev, [fieldId]: value }
        for (const dep of dependents) {
          const field = config.find(f => f.id === dep)
          next[dep] = field?.defaultValue ?? ''
        }
        return next
      })
      setErrors(prev => {
        const next = { ...prev }
        for (const dep of dependents) delete next[dep]
        return next
      })
    },
    [config, dependencyGraph]
  )

  const handleBlur = useCallback(
    (fieldId: string) => {
      const field = config.find(f => f.id === fieldId)
      if (field?.type !== 'date') return
      const value = values[fieldId] ?? ''
      if (!value) return
      const error = validateDob(value)
      setErrors(prev => {
        if (error === null) {
          const next = { ...prev }
          delete next[fieldId]
          return next
        }
        return { ...prev, [fieldId]: error }
      })
    },
    [config, values]
  )

  const handleSubmit = useCallback((): boolean => {
    const route = routingConfig[values['coverType'] ?? '']
    if (route) {
      router.push(route)
      return true
    }
    return false
  }, [values, routingConfig, router])

  return { visibleFields, values, errors, getOptions, isSubmitEnabled, handleChange, handleBlur, handleSubmit }
}
```

- [ ] **Step 4: Run tests — verify they all pass**

```bash
npx jest src/components/QuoteWidget/useQuoteForm.test.ts --no-coverage
```

Expected: All tests pass

- [ ] **Step 5: Commit**

```bash
git add src/components/QuoteWidget/useQuoteForm.ts src/components/QuoteWidget/useQuoteForm.test.ts
git commit -m "feat: add useQuoteForm hook with full test coverage"
```

---

## Task 4: `FieldRenderer` Component

**Files:**
- Create: `src/components/QuoteWidget/FieldRenderer.tsx`

- [ ] **Step 1: Create the component**

```tsx
'use client'

import type { FieldConfig, OptionItem } from './types'

interface FieldRendererProps {
  field: FieldConfig
  value: string
  options: OptionItem[]
  error?: string
  onChange: (value: string) => void
  onBlur: () => void
}

const inputClass =
  'w-full border border-[#E8E8E0] rounded-[10px] px-3.5 py-2.5 bg-white text-[13px] text-[#0A0A0A] focus:outline-none focus:ring-2 focus:ring-[#0A0A0A] focus:ring-offset-1'

const labelClass =
  'block font-mono text-[11px] uppercase tracking-[0.12em] text-[#8F8F87] mb-1.5'

function ErrorMessage({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} role="alert" className="mt-1.5 text-[12px] text-destructive">
      {message}
    </p>
  )
}

function SelectField({ field, value, options, error, onChange, onBlur }: FieldRendererProps) {
  const errorId = `${field.id}-error`
  return (
    <div data-component="SelectField">
      <label htmlFor={field.id} className={labelClass}>
        {field.label}
      </label>
      <select
        id={field.id}
        value={value}
        onChange={e => onChange(e.target.value)}
        onBlur={onBlur}
        aria-required={field.required}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        className={inputClass}
      >
        <option value="">Select...</option>
        {options.map(opt => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && <ErrorMessage id={errorId} message={error} />}
    </div>
  )
}

function DateField({ field, value, error, onChange, onBlur }: FieldRendererProps) {
  const errorId = `${field.id}-error`
  return (
    <div data-component="DateField">
      <label htmlFor={field.id} className={labelClass}>
        {field.label}
      </label>
      <input
        id={field.id}
        type="text"
        placeholder="DD/MM/YYYY"
        value={value}
        onChange={e => onChange(e.target.value)}
        onBlur={onBlur}
        aria-required={field.required}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        className={inputClass}
      />
      {error && <ErrorMessage id={errorId} message={error} />}
    </div>
  )
}

function RadioField({ field, value, options, onChange, onBlur }: FieldRendererProps) {
  return (
    <fieldset data-component="RadioField">
      <legend className={labelClass}>{field.label}</legend>
      <div className="flex gap-4">
        {options.map(opt => (
          <label
            key={opt.value}
            className="flex items-center gap-2 text-[13px] text-[#0A0A0A] cursor-pointer"
          >
            <input
              type="radio"
              name={field.id}
              value={opt.value}
              checked={value === opt.value}
              onChange={e => onChange(e.target.value)}
              onBlur={onBlur}
              aria-required={field.required}
              className="w-4 h-4 accent-[#0A0A0A]"
            />
            {opt.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function FieldRenderer(props: FieldRendererProps) {
  const { field } = props
  if (field.type === 'select') return <SelectField {...props} />
  if (field.type === 'date') return <DateField {...props} />
  if (field.type === 'radio') return <RadioField {...props} />
  return null
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/QuoteWidget/FieldRenderer.tsx
git commit -m "feat: add FieldRenderer component"
```

---

## Task 5: `QuoteForm` Component

**Files:**
- Create: `src/components/QuoteWidget/QuoteForm.tsx`

- [ ] **Step 1: Create the component**

```tsx
'use client'

import { useQuoteForm } from './useQuoteForm'
import { FieldRenderer } from './FieldRenderer'
import type { QuoteFormConfig, QuoteRoutingConfig } from './types'

interface QuoteFormProps {
  config: QuoteFormConfig
  routingConfig: QuoteRoutingConfig
  onClose: () => void
}

export function QuoteForm({ config, routingConfig, onClose }: QuoteFormProps) {
  const { visibleFields, values, errors, getOptions, isSubmitEnabled, handleChange, handleBlur, handleSubmit } =
    useQuoteForm(config, routingConfig)

  function onSubmit() {
    const navigated = handleSubmit()
    if (navigated) onClose()
  }

  return (
    <div data-component="QuoteForm" className="flex flex-col h-full overflow-hidden">
      <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">
        {visibleFields.map(field => (
          <FieldRenderer
            key={field.id}
            field={field}
            value={values[field.id] ?? ''}
            options={getOptions(field.id)}
            error={errors[field.id]}
            onChange={value => handleChange(field.id, value)}
            onBlur={() => handleBlur(field.id)}
          />
        ))}
      </div>
      <div className="px-6 py-5 border-t border-[#E8E8E0] bg-white flex-shrink-0">
        <button
          onClick={onSubmit}
          disabled={!isSubmitEnabled}
          className="w-full bg-[#0A0A0A] text-[#FAFAF7] font-medium text-[13px] py-3 rounded-[10px] transition-opacity hover:opacity-90 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 outline-none min-h-[44px]"
        >
          Update quote
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/QuoteWidget/QuoteForm.tsx
git commit -m "feat: add QuoteForm component"
```

---

## Task 6: `QuoteWidget` Component

**Files:**
- Create: `src/components/QuoteWidget/index.tsx`

- [ ] **Step 1: Create the component**

```tsx
'use client'

import { useState } from 'react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { QuoteForm } from './QuoteForm'
import type { QuoteFormConfig, QuoteRoutingConfig } from './types'

interface QuoteWidgetProps {
  config: QuoteFormConfig
  routingConfig: QuoteRoutingConfig
}

export function QuoteWidget({ config, routingConfig }: QuoteWidgetProps) {
  const [open, setOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <button
        data-component="QuoteWidgetTrigger"
        onClick={() => setOpen(true)}
        className="inline-flex items-center border border-[#0A0A0A] text-[#0A0A0A] font-medium text-[13px] px-5 py-3 rounded-[10px] hover:bg-[#0A0A0A] hover:text-[#FAFAF7] transition-colors focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 outline-none min-h-[44px]"
      >
        Update quote
      </button>
      <SheetContent side="right" showCloseButton={false} className="p-0 w-[420px] max-w-full flex flex-col gap-0">
        <SheetHeader className="px-6 py-5 bg-[#0A0A0A] flex-row items-center justify-between rounded-none flex-shrink-0">
          <SheetTitle className="text-[#FAFAF7] font-semibold text-[15px] tracking-[-0.02em] m-0">
            Confirm details
          </SheetTitle>
          <button
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="w-7 h-7 border border-white/20 rounded-[6px] flex items-center justify-center text-[#FAFAF7] text-[14px] hover:bg-white/10 transition-colors"
          >
            ✕
          </button>
        </SheetHeader>
        <QuoteForm config={config} routingConfig={routingConfig} onClose={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/QuoteWidget/index.tsx
git commit -m "feat: add QuoteWidget sheet wrapper"
```

---

## Task 7: Wire into `hospital-cover` page

**Files:**
- Modify: `src/app/hospital-cover/page.tsx`

- [ ] **Step 1: Update the page**

Replace the contents of `src/app/hospital-cover/page.tsx` with:

```tsx
import { Metadata } from 'next'
import { getProducts, toHospitalCoverProduct } from '@/lib/products'
import { ProductCarousel } from '@/components/hospital-cover/ProductCarousel'
import { QuoteWidget } from '@/components/QuoteWidget'
import quoteFormConfig from '@/data/quoteFormConfig.json'
import quoteRoutingConfig from '@/data/quoteRoutingConfig.json'
import type { QuoteFormConfig, QuoteRoutingConfig } from '@/components/QuoteWidget/types'

export const metadata: Metadata = {
  title: 'Hospital Cover | ABC Health Insurance',
  description: 'Choose from our range of hospital cover plans — from Basic to Gold.',
}

export default function HospitalCoverPage() {
  const products = getProducts().map(toHospitalCoverProduct)

  return (
    <div data-component="HospitalCoverPage">
      <div className="bg-[#FAFAF7] border-b border-[#E8E8E0] py-24">
        <div className="max-w-[1180px] mx-auto px-7">
          <div className="font-mono text-[12px] uppercase tracking-[0.12em] text-[#8F8F87] mb-5 flex gap-2.5">
            <span>Home</span>
            <span>/</span>
            <span>Hospital Cover</span>
          </div>
          <h1
            className="font-display font-semibold text-[#0A0A0A] leading-[1.02] tracking-[-0.035em] mb-5"
            style={{ fontSize: 'clamp(44px, 5.2vw, 84px)' }}
          >
            Hospital Cover
          </h1>
          <p className="text-[#5A5A55] text-[19px] leading-[1.5] max-w-[60ch] mb-8">
            From basic accident cover to comprehensive gold — find the right level of protection for you.
          </p>
          <QuoteWidget
            config={quoteFormConfig as QuoteFormConfig}
            routingConfig={quoteRoutingConfig as QuoteRoutingConfig}
          />
        </div>
      </div>
      <ProductCarousel
        products={products}
        ariaLabel="Hospital cover products"
        heading="Choose your hospital cover"
      />
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/hospital-cover/page.tsx
git commit -m "feat: add QuoteWidget to hospital cover page"
```

---

## Task 8: Wire into `extras-cover` page

**Files:**
- Modify: `src/app/extras-cover/page.tsx`

- [ ] **Step 1: Update the page**

Replace the contents of `src/app/extras-cover/page.tsx` with:

```tsx
import { Metadata } from 'next'
import { getExtrasProducts, toExtrasCoverProduct } from '@/lib/products'
import { ProductCarousel } from '@/components/hospital-cover/ProductCarousel'
import { QuoteWidget } from '@/components/QuoteWidget'
import quoteFormConfig from '@/data/quoteFormConfig.json'
import quoteRoutingConfig from '@/data/quoteRoutingConfig.json'
import type { QuoteFormConfig, QuoteRoutingConfig } from '@/components/QuoteWidget/types'

export const metadata: Metadata = {
  title: 'Extras Cover | ABC Health Insurance',
  description: 'Discover our extras cover plans with dental, optical, physiotherapy and more — find the perfect level of cover for you.',
}

export default function ExtrasCoverPage() {
  const products = getExtrasProducts().map(toExtrasCoverProduct)

  return (
    <div data-component="ExtrasCoverPage">
      <div className="bg-[#FAFAF7] border-b border-[#E8E8E0] py-24">
        <div className="max-w-[1180px] mx-auto px-7">
          <div className="font-mono text-[12px] uppercase tracking-[0.12em] text-[#8F8F87] mb-5 flex gap-2.5">
            <span>Home</span>
            <span>/</span>
            <span>Extras Cover</span>
          </div>
          <h1
            className="font-display font-semibold text-[#0A0A0A] leading-[1.02] tracking-[-0.035em] mb-5"
            style={{ fontSize: 'clamp(44px, 5.2vw, 84px)' }}
          >
            Extras Cover
          </h1>
          <p className="text-[#5A5A55] text-[19px] leading-[1.5] max-w-[60ch] mb-8">
            From dental and optical to physiotherapy — choose extras cover that fits your needs.
          </p>
          <QuoteWidget
            config={quoteFormConfig as QuoteFormConfig}
            routingConfig={quoteRoutingConfig as QuoteRoutingConfig}
          />
        </div>
      </div>
      <ProductCarousel
        products={products}
        ariaLabel="Extras cover products"
        heading="Choose your extras cover"
      />
    </div>
  )
}
```

- [ ] **Step 2: Run the full test suite to confirm nothing is broken**

```bash
npx jest --no-coverage
```

Expected: All tests pass

- [ ] **Step 3: Commit**

```bash
git add src/app/extras-cover/page.tsx
git commit -m "feat: add QuoteWidget to extras cover page"
```

---

## Task 9: Manual smoke test

- [ ] **Step 1: Start the dev server**

```bash
npm run dev
```

- [ ] **Step 2: Smoke test checklist**

Open `http://localhost:3000/hospital-cover` and verify:

1. "Update quote" button appears in the hero section
2. Clicking it opens the slide-in panel with title "Confirm details"
3. Panel shows: Residency, Cover for, Date of birth, State
4. Selecting "Couples" shows Partner DOB field
5. Selecting "Families" shows Partner DOB + Child 21–32 radio (pre-selected "No")
6. Selecting "Citizen" shows Income bracket
7. Selecting "Overseas visitor" shows Visa type + Country of citizenship, hides Income bracket
8. Selecting "Overseas student" hides Cover type, shows Visa class + Duration + Country
9. Submit button stays disabled until all visible required fields are filled
10. Entering an invalid DOB (e.g. `abc`) and tabbing out shows the format error
11. Entering an age under 17 and tabbing out shows the age error
12. Filling all fields with "Hospital only" selected → submit navigates to `/hospital-cover`
13. Filling all fields with "Extras only" selected → submit navigates to `/extras-cover`
14. Filling all fields with "Packages" selected → submit button enabled but does not navigate

- [ ] **Step 3: Repeat smoke test on `http://localhost:3000/extras-cover`**

Same checklist as above.

- [ ] **Step 4: Update changelog**

Add to `changelog.md`:

```
27-APR-2026
- Added config-driven QuoteWidget slide-in panel to hospital-cover and extras-cover pages
```

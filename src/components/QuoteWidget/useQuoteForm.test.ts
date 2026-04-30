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
    const d = new Date()
    d.setFullYear(d.getFullYear() - 121)
    const dob = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
    act(() => { result.current.handleChange('coverFor', 'couples') })
    act(() => { result.current.handleChange('partnerDob', dob) })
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

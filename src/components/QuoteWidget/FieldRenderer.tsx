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
  'w-full border border-[#E8E8E0] px-3.5 py-2.5 bg-white text-[13px] text-[#0A0A0A] focus:outline-none focus:ring-2 focus:ring-[#0A0A0A] focus:ring-offset-1'

const labelClass =
  'block font-mono text-[11px] uppercase tracking-[0.12em] text-[#8F8F87] mb-1.5'

function ErrorMessage({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} role="alert" data-component="ErrorMessage" className="mt-1.5 text-[12px] text-destructive">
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
      <div className="relative">
        <select
          id={field.id}
          value={value}
          onChange={e => onChange(e.target.value)}
          onBlur={onBlur}
          aria-required={field.required}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className={`${inputClass} appearance-none pr-10`}
        >
          <option value="">Select...</option>
          {options.map(opt => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
          <svg className="h-4 w-4 text-[#0A0A0A]" fill="none" viewBox="0 0 20 20" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="m6 8 4 4 4-4" />
          </svg>
        </div>
      </div>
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

function RadioField({ field, value, options, error, onChange, onBlur }: FieldRendererProps) {
  const errorId = `${field.id}-error`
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
              aria-describedby={error ? errorId : undefined}
              className="w-4 h-4 accent-[#0A0A0A]"
            />
            {opt.label}
          </label>
        ))}
      </div>
      {error && <ErrorMessage id={errorId} message={error} />}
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

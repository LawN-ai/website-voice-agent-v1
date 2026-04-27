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

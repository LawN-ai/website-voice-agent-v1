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

'use client'

import Link from 'next/link'
import { useState, useEffect, useRef, useCallback } from 'react'

const NAV_LINKS = [
  { label: 'Hospital Cover', href: '/hospital-cover' },
  { label: 'Extras Cover', href: '/extras-cover' },
  { label: 'Contact', href: '/contact' },
]

interface NavLinksProps {
  onClick?: () => void
}

function NavLinks({ onClick }: NavLinksProps) {
  return (
    <>
      {NAV_LINKS.map(link => (
        <Link
          key={link.href}
          href={link.href}
          onClick={onClick}
          data-component="NavbarLink"
          className="text-[#5A5A55] hover:text-[#0A0A0A] transition-colors text-sm font-medium focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 rounded outline-none px-1 py-3.5 border-b border-[#E8E8E0] md:border-0 md:py-0"
        >
          {link.label}
        </Link>
      ))}
    </>
  )
}

function closeMenuOnEscape(
  event: KeyboardEvent,
  open: boolean,
  setOpen: (value: boolean) => void,
  triggerRef: React.RefObject<HTMLButtonElement | null>
) {
  if (event.key === 'Escape' && open) {
    setOpen(false)
    triggerRef.current?.focus()
  }
}

function getMenuLabel(isOpen: boolean): string {
  return isOpen ? 'Close menu' : 'Open menu'
}

export function Navbar() {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const handleClose = useCallback(() => {
    setOpen(false)
    triggerRef.current?.focus()
  }, [])

  function handleMenuToggle() {
    setOpen(prev => !prev)
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      closeMenuOnEscape(event, open, setOpen, triggerRef)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open])

  return (
    <header
      data-component="Navbar"
      className="sticky top-0 z-50 border-b border-[#E8E8E0] bg-[#FAFAF7]/85 backdrop-blur-md"
    >
      <nav
        aria-label="Main navigation"
        className="max-w-[1180px] mx-auto px-7 h-[68px] flex items-center justify-between"
      >
        <Link
          href="/"
          data-component="NavbarBrand"
          className="flex items-center gap-2.5 focus-visible:ring-2 focus-visible:ring-[#0A0A0A] rounded outline-none"
        >
          <span
            className="w-[26px] h-[26px] rounded-[6px] bg-[#0A0A0A] text-[#FAFAF7] grid place-items-center font-display font-semibold text-sm leading-none"
            aria-hidden="true"
          >
            A
          </span>
          <span
            data-component="NavbarBrand"
            className="font-display font-semibold text-[15.5px] tracking-[-0.01em] text-[#0A0A0A]"
          >
            ABC Health Insurance
          </span>
        </Link>

        {/* Desktop links */}
        <div data-component="NavbarDesktopLinks" className="hidden md:flex items-center gap-7">
          <NavLinks />
          <Link
            href="/hospital-cover"
            data-component="NavbarGetQuote"
            className="text-sm font-medium px-[18px] py-2.5 border border-[#E8E8E0] rounded-[10px] text-[#0A0A0A] hover:border-[#0A0A0A] transition-colors focus-visible:ring-2 focus-visible:ring-[#0A0A0A] outline-none"
          >
            Get a Quote
          </Link>
        </div>

        {/* Mobile hamburger button */}
        <button
          ref={triggerRef}
          type="button"
          data-component="NavbarHamburgerButton"
          aria-label={getMenuLabel(open)}
          aria-expanded={open}
          aria-controls="mobile-nav-menu"
          onClick={handleMenuToggle}
          className="md:hidden inline-flex flex-col gap-1 items-center justify-center w-10 h-10 rounded-lg border border-[#E8E8E0] bg-white focus-visible:ring-2 focus-visible:ring-[#0A0A0A] outline-none"
        >
          <span
            className={`block w-[18px] h-[1.5px] bg-[#0A0A0A] transition-transform duration-200 ${open ? 'translate-y-[5.5px] rotate-45' : ''}`}
          />
          <span
            className={`block w-[18px] h-[1.5px] bg-[#0A0A0A] transition-opacity duration-200 ${open ? 'opacity-0' : ''}`}
          />
          <span
            className={`block w-[18px] h-[1.5px] bg-[#0A0A0A] transition-transform duration-200 ${open ? '-translate-y-[5.5px] -rotate-45' : ''}`}
          />
        </button>
      </nav>

      {/* Mobile menu — slide down */}
      <div
        data-component="NavbarMobileMenu"
        id="mobile-nav-menu"
        aria-hidden={!open}
        inert={!open}
        className={`md:hidden overflow-hidden transition-all duration-300 ease-in-out ${open ? 'max-h-96' : 'max-h-0'}`}
      >
        <nav
          data-component="NavbarMobileLinks"
          aria-label="Mobile navigation"
          className="flex flex-col px-5 pb-5 bg-[#FAFAF7] border-b border-[#E8E8E0]"
        >
          <div className="flex justify-end py-2">
            <button
              type="button"
              aria-label="Close menu"
              onClick={handleClose}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E8E8E0] bg-white text-[#0A0A0A] focus-visible:ring-2 focus-visible:ring-[#0A0A0A] outline-none"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <NavLinks onClick={handleClose} />
          <Link
            href="/hospital-cover"
            onClick={handleClose}
            className="mt-3 text-sm font-medium px-[18px] py-3 border border-[#E8E8E0] rounded-[10px] text-[#0A0A0A] hover:border-[#0A0A0A] transition-colors text-center focus-visible:ring-2 focus-visible:ring-[#0A0A0A] outline-none"
          >
            Get a Quote
          </Link>
        </nav>
      </div>
    </header>
  )
}

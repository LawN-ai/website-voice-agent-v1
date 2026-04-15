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
          className="text-white hover:text-blue-200 transition-colors text-sm font-medium focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0057B8] rounded outline-none px-1"
        >
          {link.label}
        </Link>
      ))}
    </>
  )
}

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <line x1="2" y1="2" x2="18" y2="18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="18" y1="2" x2="2" y2="18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

function HamburgerIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <rect y="3" width="22" height="2.5" rx="1.25" fill="currentColor" />
      <rect y="10" width="22" height="2.5" rx="1.25" fill="currentColor" />
      <rect y="17" width="22" height="2.5" rx="1.25" fill="currentColor" />
    </svg>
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
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  const handleClose = useCallback(() => {
    setOpen(false)
    triggerRef.current?.focus()
  }, [])

  function handleMenuToggle() {
    setOpen(prev => !prev)
  }

  useEffect(() => {
    if (open) closeButtonRef.current?.focus()
  }, [open])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      closeMenuOnEscape(event, open, setOpen, triggerRef)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open])

  return (
    <header data-component="Navbar" className="bg-[#0057B8] text-white">
      <nav
        aria-label="Main navigation"
        className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between"
      >
        <Link
          href="/"
          data-component="NavbarBrand"
          className="font-bold text-lg tracking-tight text-white hover:text-blue-200 focus-visible:ring-2 focus-visible:ring-white rounded outline-none"
        >
          Dupa Health Insurance
        </Link>

        {/* Desktop links */}
        <div data-component="NavbarDesktopLinks" className="hidden md:flex items-center gap-6">
          <NavLinks />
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
          className="md:hidden inline-flex items-center justify-center size-8 rounded-lg text-white hover:bg-[#004a9e] focus-visible:ring-2 focus-visible:ring-white outline-none"
        >
          <HamburgerIcon />
        </button>
      </nav>

      {/* Mobile menu overlay */}
      <div
        data-component="NavbarMobileMenu"
        id="mobile-nav-menu"
        aria-hidden={!open}
        inert={!open}
        className={`fixed inset-y-0 right-0 z-50 w-64 bg-[#0057B8] shadow-lg flex flex-col transition-transform duration-200 ${open ? 'translate-x-0' : 'translate-x-full'}`}
      >
        <div className="flex justify-end px-4 py-4">
          <button
            ref={closeButtonRef}
            type="button"
            data-component="NavbarMobileCloseButton"
            aria-label="Close menu"
            onClick={handleClose}
            className="inline-flex items-center justify-center size-8 rounded-lg text-white hover:bg-[#004a9e] focus-visible:ring-2 focus-visible:ring-white outline-none"
          >
            <CloseIcon />
          </button>
        </div>
        <nav
          data-component="NavbarMobileLinks"
          aria-label="Mobile navigation"
          className="flex flex-col gap-6 px-6"
        >
          <NavLinks onClick={handleClose} />
        </nav>
      </div>
    </header>
  )
}

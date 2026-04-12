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

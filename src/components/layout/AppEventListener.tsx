'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { getProductsForAgent } from '@/lib/products'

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

    const handleGetProducts = () => {
      try {
        const products = getProductsForAgent()
        window.dispatchEvent(
          new CustomEvent('app:products-ready', {
            detail: { products },
          })
        )
      } catch (error) {
        console.error('Failed to fetch products:', error)
        // Dispatch error response
        window.dispatchEvent(
          new CustomEvent('app:products-ready', {
            detail: { products: [], error: true },
          })
        )
      }
    }

    window.addEventListener('app:get-products', handleGetProducts)

    return () => {
      window.removeEventListener('app:navigate', handleNavigate)
      window.removeEventListener('app:get-products', handleGetProducts)
    }
  }, [router])

  return <div data-component="appEventListener" style={{ display: 'none' }} />
}

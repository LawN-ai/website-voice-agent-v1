'use client'

import { useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { getProductsForAgent } from '@/lib/products'

export function AppEventListener() {
  const router = useRouter()
  const pathname = usePathname()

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
        const allProducts = getProductsForAgent()

        // Filter products based on current page
        const filteredProducts = allProducts.filter(product => {
          if (pathname.includes('/hospital-cover')) {
            return product.cover_type === 'hospital'
          } else if (pathname.includes('/extras-cover')) {
            return product.cover_type === 'extras'
          }
          // If not on a product page, return all products
          return true
        })

        window.dispatchEvent(
          new CustomEvent('app:products-ready', {
            detail: { products: filteredProducts },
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
  }, [router, pathname])

  return <div data-component="appEventListener" style={{ display: 'none' }} />
}

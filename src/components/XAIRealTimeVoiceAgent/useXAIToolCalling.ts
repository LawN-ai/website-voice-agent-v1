// window.scrollToProduct is declared globally in src/lib/globals.d.ts

interface ToolParameter {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array' | 'null'
  description?: string
}

interface ToolDefinition {
  type: 'function'
  name: string
  description: string
  parameters: {
    type: 'object'
    properties: Record<string, ToolParameter>
    required?: string[]
  }
}

export const toolDefinitions: ToolDefinition[] = [
  {
    type: 'function',
    name: 'navigate_to_page',
    description: 'Navigate the user to a page on the website.',
    parameters: {
      type: 'object',
      properties: {
        page: { type: 'string', description: 'The path to navigate to (e.g. /hospital-cover)' },
      },
      required: ['page'],
    },
  },
  {
    type: 'function',
    name: 'get_available_products',
    description: 'Get the list of available insurance products on the current page.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    type: 'function',
    name: 'scroll_to_product',
    description: 'Scroll to and highlight a specific product on the current page.',
    parameters: {
      type: 'object',
      properties: {
        product_name: { type: 'string', description: 'The exact product name to scroll to.' },
      },
      required: ['product_name'],
    },
  },
]

function handleNavigatePage(args: Record<string, unknown>): string {
  const page = args.page
  if (typeof page !== 'string' || page.trim() === '') {
    return JSON.stringify({ status: 'error', message: 'Invalid or missing page argument.' })
  }
  window.dispatchEvent(new CustomEvent('app:navigate', { detail: { path: page } }))
  const isProductCategory = page === '/hospital-cover' || page === '/extras-cover'
  const response: Record<string, unknown> = {
    status: 'success',
    current_path: page,
    message: isProductCategory
      ? `Navigated to ${page}. Call get_available_products() to see available product covers.`
      : `Navigated to ${page} successfully.`,
  }
  if (isProductCategory) {
    response.suggested_next_action = 'get_available_products'
  }
  return JSON.stringify(response)
}

function handleGetAvailableProducts(): Promise<string> {
  return new Promise<string>((resolve) => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null

    const onProductsReady = (event: Event) => {
      if (timeoutId !== null) clearTimeout(timeoutId)
      window.removeEventListener('app:products-ready', onProductsReady)
      const detail = (event as CustomEvent).detail
      if (!detail) {
        resolve(JSON.stringify({ status: 'error', message: 'Invalid products-ready event: missing detail' }))
        return
      }
      const { products } = detail
      resolve(JSON.stringify({
        status: 'success',
        message: "Here are all available insurance plans. You can present these options to the user and help them choose. Call navigate_to_page(path) with any product's path to show full details.",
        products,
      }))
    }

    window.addEventListener('app:products-ready', onProductsReady)
    window.dispatchEvent(new CustomEvent('app:get-products'))

    timeoutId = setTimeout(() => {
      window.removeEventListener('app:products-ready', onProductsReady)
      resolve(JSON.stringify({ status: 'error', message: 'Failed to fetch products (timeout)' }))
    }, 5000)
  })
}

function handleScrollToProduct(args: Record<string, unknown>): string {
  const product_name = args.product_name
  if (typeof product_name !== 'string' || product_name.trim() === '') {
    return JSON.stringify({ status: 'error', message: 'Invalid or missing product_name argument.' })
  }
  if (window.scrollToProduct) {
    window.scrollToProduct(product_name)
    return JSON.stringify({
      status: 'success',
      message: `Scrolled to ${product_name} product and highlighted it for 3 seconds.`,
    })
  }
  return JSON.stringify({
    status: 'error',
    message: 'scrollToProduct is not available. Navigate to a product page first.',
  })
}

export function executeToolCall(name: string, args: Record<string, unknown>): Promise<string> {
  switch (name) {
    case 'navigate_to_page':
      return Promise.resolve(handleNavigatePage(args))
    case 'get_available_products':
      return handleGetAvailableProducts()
    case 'scroll_to_product':
      return Promise.resolve(handleScrollToProduct(args))
    default:
      return Promise.resolve(JSON.stringify({ status: 'error', message: `Unknown tool: ${name}` }))
  }
}

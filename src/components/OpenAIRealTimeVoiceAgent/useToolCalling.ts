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
  return Promise.resolve(JSON.stringify({ status: 'error', message: 'Not implemented' }))
}

function handleScrollToProduct(_args: Record<string, unknown>): string {
  return JSON.stringify({ status: 'error', message: 'Not implemented' })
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

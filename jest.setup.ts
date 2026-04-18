import '@testing-library/jest-dom'

// Polyfill Response.json for tests (not available in jsdom)
if (typeof Response === 'undefined') {
  ;(global as any).Response = {
    json: (data: unknown, init?: ResponseInit) => ({
      status: init?.status ?? 200,
      json: async () => data,
    }),
  }
}

// Mock scrollTo for HTMLElement in tests
window.HTMLElement.prototype.scrollTo = function (this: HTMLElement, options: any) {
  if (typeof options === 'object' && options.left !== undefined) {
    this.scrollLeft = options.left
  }
} as any

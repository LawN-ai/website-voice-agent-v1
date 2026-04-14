import '@testing-library/jest-dom'

// Mock scrollTo for HTMLElement in tests
window.HTMLElement.prototype.scrollTo = function (options: any) {
  if (typeof options === 'object' && options.left !== undefined) {
    this.scrollLeft = options.left
  }
} as any

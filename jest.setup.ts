import '@testing-library/jest-dom'

// Polyfill Request for tests (Web Fetch API not available in jsdom)
if (typeof Request === 'undefined') {
  ;(global as any).Request = class Request {
    url: string
    method: string
    headers: Map<string, string>
    private _body: string

    constructor(url: string, init?: RequestInit) {
      this.url = url
      this.method = init?.method ?? 'GET'
      this.headers = new Map(Object.entries((init?.headers as Record<string, string>) ?? {}))
      this._body = (init?.body as string) ?? ''
    }

    async json() {
      return JSON.parse(this._body)
    }
  }
}

// Polyfill Response for tests (Web Fetch API not available in jsdom)
if (typeof Response === 'undefined') {
  ;(global as any).Response = class Response {
    status: number
    private _body: string

    constructor(body?: string, init?: ResponseInit) {
      this._body = body ?? ''
      this.status = init?.status ?? 200
    }

    async json() {
      return JSON.parse(this._body)
    }

    async text() {
      return this._body
    }

    static json(data: unknown, init?: ResponseInit) {
      return new (global as any).Response(JSON.stringify(data), init)
    }
  }
}

// Mock scrollTo for HTMLElement in tests
window.HTMLElement.prototype.scrollTo = function (this: HTMLElement, options: any) {
  if (typeof options === 'object' && options.left !== undefined) {
    this.scrollLeft = options.left
  }
} as any

import { test, expect, type Page, type Locator } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

/**
 * WHAT THIS TEST PROTECTS
 * When a voice agent says "let me show you Bronze Basic", it calls its scroll_to_product tool,
 * which calls window.scrollToProduct(name). That function is registered by
 * src/components/hospital-cover/ProductCarousel.tsx. It puts a "Now showing" label on the card
 * straight away, then smooth-scrolls the carousel to it. This test calls it directly (the voice
 * agents are switched off on staging) and checks the requested card ends up FULLY visible
 * inside the carousel: not hidden, and not cut off at either edge.
 *
 * WHY IT EXISTS (bug history, 19-DEC-2026)
 * Reported symptom (Gemini session, 16-DEC-2026, in Langfuse): the agent scrolled from
 * "Gold Comprehensive" to "Bronze Basic"; Bronze Basic got the label but was hidden, and the
 * user saw "Bronze Plus" instead. It seemed to happen "sometimes".
 * Cause: scrollToProduct measured the card's position from the page's left edge instead of
 * from the carousel's left edge, so the scroll overshot by the carousel's distance from the
 * page edge. That distance grows with the browser page width. Below ~2040px it pushes the card
 * against the carousel's left edge instead of centring it; from ~2040px up the carousel snaps
 * one card too far and the requested card is hidden. "Sometimes" = whichever width the browser
 * had at the time (monitor scaling, browser zoom, window size).
 *
 * WHAT IT CHECKS
 * - Both listing pages (PAGES), at the page widths in VIEWPORT_WIDTHS:
 *   1707 = a 2560px monitor at 150% Windows scaling (just below where it breaks).
 *   2048 = a 2560px monitor at 125% scaling (just above where it breaks).
 *   2560 = a 2560px monitor at 100% (cards hidden up to 315px past the left edge).
 * - Every product, starting with the carousel scrolled fully left ('start') and fully right
 *   ('end'), so both scroll directions are tested.
 * - REPORTED_MOVES: the exact card-to-card moves from real bug reports, starting from the card
 *   the agent had scrolled to before.
 * - "Fully visible" = the card's left and right edges are inside the carousel, within
 *   EDGE_TOLERANCE_PX for sub-pixel rounding. A card sitting right against the edge passes on
 *   purpose: the carousel snaps each card's left edge to its own left edge (snap-start), so
 *   that is where a correctly scrolled card lands.
 *
 * IF THIS TEST FAILS
 * - The failure message gives the product, where the scroll started, and the gaps: a negative
 *   leftGap means the card is cut off or hidden on the left, a negative rightGap on the right.
 * - The e2e-evidence/ screenshot shows what the carousel looked like.
 * - Look first at scrollToProduct in ProductCarousel.tsx, then at anything that changes the
 *   carousel's width, padding or scroll-snap classes.
 * - If the carousel was changed ON PURPOSE (e.g. redesigned as a grid), update or delete this
 *   test in the same PR and explain why in the PR description. See e2e/README.md.
 *
 * EVIDENCE OUTPUT: do not change its shape without updating the reader
 * writeResults() writes e2e-evidence/results-<page>-<width>.json. The PR evidence comment is
 * built from these files by .github/scripts/build-evidence-comment.mjs, which reads the
 * CheckResult fields below (page, width, product, from, leftGap, rightGap, pass, screenshot).
 * Renaming or removing a field silently breaks that comment.
 */

const PAGES = ['/hospital-cover', '/extras-cover']
const VIEWPORT_WIDTHS = [1024, 1440, 1707, 2048, 2560]
const VIEWPORT_HEIGHT = 1000
const EDGE_TOLERANCE_PX = 1
// Card-to-card moves taken from real bug reports. Add one when a new report comes in.
const REPORTED_MOVES: Record<string, ReportedMove[]> = {
  '/hospital-cover': [{ from: 'Gold Comprehensive', to: 'Bronze Basic' }], // Gemini, 16-DEC-2026
}
// A smooth scroll can take a moment to start; after that, it has finished once scrollLeft
// stops changing.
const SCROLL_START_TIMEOUT_MS = 1_500
const SCROLL_POLL_MS = 150
const EVIDENCE_DIR = path.join(process.cwd(), 'e2e-evidence')
const SCREENSHOT_HEIGHT_PX = 420
// Per test (page + width); the rest of the failures are still listed in the results file.
const MAX_FAILURE_SCREENSHOTS = 3
// Hide the sticky navbar so it doesn't cover the cards in screenshots.
const SCREENSHOT_STYLE = 'header { visibility: hidden !important; }'

type CarouselEnd = 'start' | 'end'

// One row per scroll that was checked. Read by .github/scripts/build-evidence-comment.mjs.
// `from` is where the scroll started: 'start', 'end', or 'card "<previous product>"'.
interface CheckResult {
  page: string
  width: number
  product: string
  from: string
  leftGap: number
  rightGap: number
  pass: boolean
  screenshot?: string
}

interface ReportedMove {
  from: string
  to: string
}

interface Gaps {
  leftGap: number
  rightGap: number
}

interface CheckContext {
  page: Page
  pagePath: string
  width: number
  failureScreenshots: number
}

function carouselOf(page: Page): Locator {
  return page.getByLabel('Scroll through products using arrow keys')
}

async function getProductNames(page: Page): Promise<string[]> {
  return carouselOf(page).locator('[data-component="ProductCard"] h3').allTextContents()
}

async function jumpCarouselTo(page: Page, end: CarouselEnd): Promise<void> {
  await carouselOf(page).evaluate((el, pos) => {
    el.scrollTo({ left: pos === 'start' ? 0 : el.scrollWidth, behavior: 'instant' })
  }, end)
}

// Calls the same function the voice agents' scroll_to_product tool calls, then waits for the
// smooth scroll (and scroll-snap) to finish.
async function scrollToProductAndWait(page: Page, product: string): Promise<void> {
  await carouselOf(page).evaluate(async (el, args) => {
    const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
    const before = el.scrollLeft
    window.scrollToProduct?.(args.product)
    for (let waited = 0; el.scrollLeft === before && waited < args.startTimeoutMs; waited += args.pollMs) {
      await sleep(args.pollMs)
    }
    let previous = -1
    for (let attempt = 0; attempt < 40 && el.scrollLeft !== previous; attempt++) {
      previous = el.scrollLeft
      await sleep(args.pollMs)
    }
  }, { product, startTimeoutMs: SCROLL_START_TIMEOUT_MS, pollMs: SCROLL_POLL_MS })
}

async function measureCardGaps(page: Page, productName: string): Promise<Gaps> {
  return carouselOf(page).evaluate((el, name) => {
    const cards = Array.from(el.querySelectorAll('[data-component="ProductCard"]'))
    const card = cards.find(c => c.querySelector('h3')?.textContent === name)
    if (!card) throw new Error(`Card not found: ${name}`)
    const container = el.getBoundingClientRect()
    const cardRect = card.getBoundingClientRect()
    return {
      leftGap: Math.round(cardRect.left - container.left),
      rightGap: Math.round(container.right - cardRect.right),
    }
  }, productName)
}

function isFullyVisible(gaps: Gaps): boolean {
  return gaps.leftGap >= -EDGE_TOLERANCE_PX && gaps.rightGap >= -EDGE_TOLERANCE_PX
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function screenshotName(ctx: CheckContext, product: string, from: string): string {
  return `${slugify(ctx.pagePath)}-${ctx.width}-from-${slugify(from)}-to-${slugify(product)}.png`
}

function shouldScreenshot(ctx: CheckContext, pass: boolean, takeSampleScreenshot: boolean): boolean {
  if (pass) return takeSampleScreenshot
  if (ctx.failureScreenshots >= MAX_FAILURE_SCREENSHOTS) return false
  ctx.failureScreenshots++
  return true
}

// Measures the card after a scroll, saves a screenshot for the first few failures (or when
// asked), and records a soft assertion so every move is checked even after a failure.
async function recordCheck(
  ctx: CheckContext,
  product: string,
  from: string,
  takeSampleScreenshot: boolean,
): Promise<CheckResult> {
  const gaps = await measureCardGaps(ctx.page, product)
  const pass = isFullyVisible(gaps)
  const result: CheckResult = { page: ctx.pagePath, width: ctx.width, product, from, ...gaps, pass }

  if (shouldScreenshot(ctx, pass, takeSampleScreenshot)) {
    result.screenshot = screenshotName(ctx, product, from)
    await saveCarouselScreenshot(ctx.page, result.screenshot)
  }
  expect.soft(pass, `"${product}" from ${from}: leftGap=${gaps.leftGap}px rightGap=${gaps.rightGap}px`).toBe(true)
  return result
}

async function checkFromEachEnd(ctx: CheckContext, products: string[]): Promise<CheckResult[]> {
  const sampleProduct = products[Math.floor(products.length / 2)]
  const results: CheckResult[] = []
  for (const end of ['start', 'end'] as const) {
    for (const product of products) {
      await jumpCarouselTo(ctx.page, end)
      await scrollToProductAndWait(ctx.page, product)
      results.push(await recordCheck(ctx, product, end, end === 'start' && product === sampleProduct))
    }
  }
  return results
}

// Replays each reported move: scroll to the card the agent showed before, then to the target.
async function checkReportedMoves(ctx: CheckContext): Promise<CheckResult[]> {
  const results: CheckResult[] = []
  for (const move of REPORTED_MOVES[ctx.pagePath] ?? []) {
    await scrollToProductAndWait(ctx.page, move.from)
    await scrollToProductAndWait(ctx.page, move.to)
    results.push(await recordCheck(ctx, move.to, `card "${move.from}"`, false))
  }
  return results
}

// Crop to the top of the carousel section: heading, arrows and card names.
async function saveCarouselScreenshot(page: Page, fileName: string): Promise<void> {
  const box = await page.locator('[data-component="ProductCarousel"]').boundingBox()
  if (!box) return
  await page.screenshot({
    path: path.join(EVIDENCE_DIR, fileName),
    style: SCREENSHOT_STYLE,
    clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, SCREENSHOT_HEIGHT_PX) },
  })
}

function writeResults(ctx: CheckContext, results: CheckResult[]): void {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true })
  const file = path.join(EVIDENCE_DIR, `results-${slugify(ctx.pagePath)}-${ctx.width}.json`)
  fs.writeFileSync(file, JSON.stringify(results, null, 2))
}

async function openCarousel(page: Page, pagePath: string, width: number): Promise<void> {
  await page.setViewportSize({ width, height: VIEWPORT_HEIGHT })
  await page.goto(pagePath)
  await page.waitForFunction(() => typeof window.scrollToProduct === 'function')
  await page.locator('[data-component="ProductCarousel"]').evaluate(el => el.scrollIntoView({ block: 'start' }))
}

for (const pagePath of PAGES) {
  for (const width of VIEWPORT_WIDTHS) {
    test(`scroll_to_product shows the whole card on ${pagePath} at ${width}px`, async ({ page }) => {
      await openCarousel(page, pagePath, width)
      const ctx: CheckContext = { page, pagePath, width, failureScreenshots: 0 }
      const products = await getProductNames(page)

      // Reported moves first, so a failure there is the first screenshot in the PR comment.
      const results = [
        ...await checkReportedMoves(ctx),
        ...await checkFromEachEnd(ctx, products),
      ]
      writeResults(ctx, results)
    })
  }
}

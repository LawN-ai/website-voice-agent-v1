import { test, expect, type Page, type Locator } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

/**
 * WHAT THIS TEST PROTECTS
 * When a voice agent says "let me show you Bronze Basic", it calls its scroll_to_product tool,
 * which calls window.scrollToProduct(name). That function is registered by
 * src/components/hospital-cover/ProductCarousel.tsx. This test calls it directly (the voice
 * agents are switched off on staging) and checks the requested card ends up FULLY visible
 * inside the carousel: not hidden, and not cut off at either edge.
 *
 * WHY IT EXISTS (bug history, 19-DEC-2026)
 * The card sometimes landed off-screen or half cut off. Cause: scrollToProduct measured the
 * card's position from the page's left edge instead of from the carousel's left edge, so the
 * scroll overshot by the carousel's distance from the page edge. That distance grows with
 * screen width, so the bug was invisible on a laptop and worst on wide monitors.
 *
 * WHAT IT CHECKS
 * - Both listing pages (PAGES), at four screen widths (VIEWPORT_WIDTHS). Keep 2560: it is
 *   where the original bug was worst (cards hidden up to 315px past the left edge).
 * - Every product, starting from each end of the carousel ('start' = scrolled fully left,
 *   'end' = scrolled fully right), so both scrolling directions are tested.
 * - "Fully visible" = the card's left and right edges are inside the carousel, within
 *   EDGE_TOLERANCE_PX for sub-pixel rounding.
 *
 * IF THIS TEST FAILS
 * - The failure message gives the product, the starting end, and the gaps: a negative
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
const VIEWPORT_WIDTHS = [1024, 1440, 1920, 2560]
const VIEWPORT_HEIGHT = 1000
const EDGE_TOLERANCE_PX = 1
const EVIDENCE_DIR = path.join(process.cwd(), 'e2e-evidence')
const SCREENSHOT_HEIGHT_PX = 420
// Hide the sticky navbar so it doesn't cover the cards in screenshots.
const SCREENSHOT_STYLE = 'header { visibility: hidden !important; }'

type StartPosition = 'start' | 'end'

// One row per product per starting end. Read by .github/scripts/build-evidence-comment.mjs.
interface CheckResult {
  page: string
  width: number
  product: string
  from: StartPosition
  leftGap: number
  rightGap: number
  pass: boolean
  screenshot?: string
}

interface Gaps {
  leftGap: number
  rightGap: number
}

function carouselOf(page: Page): Locator {
  return page.getByLabel('Scroll through products using arrow keys')
}

async function getProductNames(page: Page): Promise<string[]> {
  return carouselOf(page).locator('[data-component="ProductCard"] h3').allTextContents()
}

async function jumpCarouselTo(page: Page, position: StartPosition): Promise<void> {
  await carouselOf(page).evaluate((el, pos) => {
    el.scrollTo({ left: pos === 'start' ? 0 : el.scrollWidth, behavior: 'instant' })
  }, position)
}

// Smooth scrolling + scroll-snap take a moment; wait until scrollLeft stops changing.
async function waitForScrollToSettle(page: Page): Promise<void> {
  await carouselOf(page).evaluate(async (el) => {
    const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
    let previous = -1
    for (let attempt = 0; attempt < 40; attempt++) {
      await sleep(150)
      if (el.scrollLeft === previous) return
      previous = el.scrollLeft
    }
  })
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

function screenshotName(pagePath: string, width: number, product: string, from: StartPosition): string {
  const slug = product.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return `${pagePath.replace('/', '')}-${width}-${from}-${slug}.png`
}

async function checkProduct(
  page: Page,
  pagePath: string,
  width: number,
  product: string,
  from: StartPosition,
  isSample: boolean,
): Promise<CheckResult> {
  await jumpCarouselTo(page, from)
  await page.evaluate(name => window.scrollToProduct?.(name), product)
  await waitForScrollToSettle(page)
  const gaps = await measureCardGaps(page, product)
  const pass = isFullyVisible(gaps)
  const result: CheckResult = { page: pagePath, width, product, from, ...gaps, pass }

  if (!pass || isSample) {
    result.screenshot = screenshotName(pagePath, width, product, from)
    await saveCarouselScreenshot(page, result.screenshot)
  }
  return result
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

function writeResults(pagePath: string, width: number, results: CheckResult[]): void {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true })
  const file = path.join(EVIDENCE_DIR, `results${pagePath.replace('/', '-')}-${width}.json`)
  fs.writeFileSync(file, JSON.stringify(results, null, 2))
}

for (const pagePath of PAGES) {
  for (const width of VIEWPORT_WIDTHS) {
    test(`scroll_to_product shows the whole card on ${pagePath} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: VIEWPORT_HEIGHT })
      await page.goto(pagePath)
      await page.waitForFunction(() => typeof window.scrollToProduct === 'function')
      await page.locator('[data-component="ProductCarousel"]').evaluate(el => el.scrollIntoView({ block: 'start' }))

      const products = await getProductNames(page)
      const sampleProduct = products[Math.floor(products.length / 2)]
      const results: CheckResult[] = []

      for (const from of ['start', 'end'] as const) {
        for (const product of products) {
          const isSample = from === 'start' && product === sampleProduct
          const result = await checkProduct(page, pagePath, width, product, from, isSample)
          results.push(result)
          expect.soft(
            result.pass,
            `"${product}" from ${from}: leftGap=${result.leftGap}px rightGap=${result.rightGap}px`,
          ).toBe(true)
        }
      }

      writeResults(pagePath, width, results)
    })
  }
}

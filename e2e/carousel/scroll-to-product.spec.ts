/**
 * WHAT THIS TEST PROTECTS
 * When a voice agent calls scrollToProduct (window.scrollToProduct, shared by all voice agents),
 * the requested product card ends up fully visible inside the carousel.
 *
 * WHY IT EXISTS (issue #12, 19-DEC-2026)
 * On wide screens (~2040px and up) the card got highlighted but stayed hidden: e.g. after
 * "Gold Comprehensive" then "Bronze Basic", Bronze Basic was off-screen to the left. The scroll
 * offset was measured from the page instead of from the carousel, so it grew with the page's
 * side margin.
 *
 * WHAT IT CHECKS
 * Every product on /hospital-cover and /extras-cover, starting from both ends of the carousel,
 * at 1440, 2048 and 2560px wide. 1440px = a common laptop width (worked before the fix);
 * 2048px = a 2560px monitor at 125% scaling, where the bug was reported; 2560px = 100% scaling.
 *
 * IF THIS TEST FAILS
 * Look at scrollToProduct in src/components/hospital-cover/ProductCarousel.tsx (how the target
 * scroll offset is computed) and the carousel's scroll-snap / positioning classes.
 *
 * EVIDENCE OUTPUT
 * Saves e2e-evidence/hospital-2048-bronze-basic.png: the carousel after the issue's exact steps.
 */
import { test, expect, type Locator, type Page } from '@playwright/test'

interface CarouselPage {
  path: string
  products: string[]
}

interface Box {
  left: number
  right: number
}

const WIDTHS = [1440, 2048, 2560]
const HEIGHT = 1000

const PAGES: CarouselPage[] = [
  {
    path: '/hospital-cover',
    products: [
      'Basic Accident Only',
      'Basic Plus Starter',
      'Bronze Basic',
      'Bronze Plus Select',
      'Bronze Plus Advantage',
      'Silver Plus Classic',
      'Silver Plus Advanced',
      'Gold Comprehensive',
    ],
  },
  {
    path: '/extras-cover',
    products: [
      'Extras Saver',
      'Freedom 50 Extras',
      'Starter Extras',
      'Freedom 60 Extras',
      'Core Extras',
      'Freedom 60 Boost Extras',
      'Wellness Extras',
      'Super Extras',
      'Super Extras Active',
      'Top Extras',
      'Top Extras Boost',
    ],
  },
]

// Sub-pixel rounding allowance only; a hidden card is off by hundreds of pixels.
const TOLERANCE_PX = 1

function scrollContainer(page: Page): Locator {
  return page.locator('[data-component="ProductCarousel"]').getByLabel('Scroll through products using arrow keys')
}

function productCard(page: Page, name: string): Locator {
  return page
    .locator('[data-component="ProductCard"]')
    .filter({ has: page.getByRole('heading', { name, exact: true }) })
}

async function openCarousel(page: Page, width: number, path: string): Promise<void> {
  await page.setViewportSize({ width, height: HEIGHT })
  await page.goto(path)
  await page.waitForFunction(() => typeof window.scrollToProduct === 'function')
  await scrollContainer(page).scrollIntoViewIfNeeded()
}

/** Waits until the carousel's scrollLeft has stopped changing (smooth scroll + snap finished). */
async function waitForScrollToSettle(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      new Promise<boolean>(resolve => {
        const el = document.querySelector<HTMLElement>(
          '[data-component="ProductCarousel"] [aria-label="Scroll through products using arrow keys"]',
        )
        if (!el) return resolve(false)
        let last = el.scrollLeft
        let stableFrames = 0
        function check() {
          if (!el) return resolve(false)
          stableFrames = el.scrollLeft === last ? stableFrames + 1 : 0
          last = el.scrollLeft
          if (stableFrames >= 20) return resolve(true)
          requestAnimationFrame(check)
        }
        requestAnimationFrame(check)
      }),
    undefined,
    { timeout: 10_000 },
  )
}

async function jumpTo(page: Page, edge: 'start' | 'end'): Promise<void> {
  await scrollContainer(page).evaluate((el, target) => {
    const left = target === 'start' ? 0 : el.scrollWidth - el.clientWidth
    el.scrollTo({ left, behavior: 'instant' })
  }, edge)
  await waitForScrollToSettle(page)
}

async function scrollToProduct(page: Page, name: string): Promise<void> {
  await page.evaluate(productName => window.scrollToProduct?.(productName), name)
  await waitForScrollToSettle(page)
}

async function horizontalBox(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  if (!box) throw new Error('element has no bounding box')
  return { left: box.x, right: box.x + box.width }
}

async function expectCardFullyVisible(page: Page, name: string, context: string): Promise<void> {
  const container = await horizontalBox(scrollContainer(page))
  const card = await horizontalBox(productCard(page, name))
  const leftGap = Math.round(card.left - container.left)
  const rightGap = Math.round(container.right - card.right)
  expect(
    leftGap >= -TOLERANCE_PX && rightGap >= -TOLERANCE_PX,
    `"${name}" ${context}: leftGap=${leftGap}px rightGap=${rightGap}px (both must be >= 0)`,
  ).toBe(true)
}

for (const width of WIDTHS) {
  for (const { path, products } of PAGES) {
    test(`${path} at ${width}px: scrollToProduct shows every product fully`, async ({ page }) => {
      await openCarousel(page, width, path)
      for (const name of products) {
        for (const edge of ['start', 'end'] as const) {
          await jumpTo(page, edge)
          await scrollToProduct(page, name)
          await expectCardFullyVisible(page, name, `from ${edge} at ${width}px on ${path}`)
        }
      }
    })
  }
}

test('issue #12 steps at 2048px: Gold Comprehensive then Bronze Basic shows Bronze Basic', async ({ page }) => {
  await openCarousel(page, 2048, '/hospital-cover')
  await scrollToProduct(page, 'Gold Comprehensive')
  await expectCardFullyVisible(page, 'Gold Comprehensive', 'first step at 2048px')
  await scrollToProduct(page, 'Bronze Basic')
  await page.locator('[data-component="ProductCarousel"]').screenshot({
    path: 'e2e-evidence/hospital-2048-bronze-basic.png',
  })
  await expectCardFullyVisible(page, 'Bronze Basic', 'after Gold Comprehensive at 2048px')
})

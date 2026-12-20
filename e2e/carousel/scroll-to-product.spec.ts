import { expect, test, type Locator, type Page } from '@playwright/test'

/**
 * WHAT THIS TEST PROTECTS
 * A product selected by a voice agent is fully visible inside its carousel.
 *
 * WHY IT EXISTS (issue #12, 20-DEC-2026)
 * At wide viewports, scrolling back from Gold Comprehensive to Bronze Basic
 * left Bronze Basic hidden to the left of the carousel.
 *
 * WHAT IT CHECKS
 * Every product on Hospital Cover and Extras Cover at 1440x900 and 2048x1000.
 * The 2048px width reproduces the reported bug; 1440px checks the known-good layout.
 *
 * IF THIS TEST FAILS
 * Check scrollToProduct in ProductCarousel.tsx and the scroll container's geometry.
 *
 * EVIDENCE OUTPUT
 * This test does not save screenshots; Playwright captures them automatically on failure.
 */

interface ProductVisibility {
  fullyVisible: boolean
  leftGap: number
  rightGap: number
}

interface Viewport {
  width: number
  height: number
}

async function waitForScrollToSettle(container: Locator) {
  let lastPosition = await container.evaluate(element => element.scrollLeft)
  let stableChecks = 0

  await expect.poll(async () => {
    const currentPosition = await container.evaluate(element => element.scrollLeft)
    stableChecks = Math.abs(currentPosition - lastPosition) < 0.5 ? stableChecks + 1 : 0
    lastPosition = currentPosition
    return stableChecks >= 3
  }, { message: 'Expected the carousel scroll position to settle.' }).toBe(true)
}

async function scrollToProduct(page: Page, container: Locator, productName: string) {
  await page.evaluate((name) => {
    const scroll = (window as Window & { scrollToProduct?: (value: string) => void }).scrollToProduct
    if (!scroll) throw new Error('window.scrollToProduct is not registered.')
    scroll(name)
  }, productName)

  await waitForScrollToSettle(container)

  await expect.poll(async (): Promise<string> => page.evaluate((name) => {
    const carousel = document.querySelector('[data-component="ProductCarousel"]')
    const scrollContainer = carousel?.querySelector<HTMLElement>(
      '[aria-label="Scroll through products using arrow keys"]'
    )
    const card = Array.from(carousel?.querySelectorAll<HTMLElement>('[data-component="ProductCard"]') ?? [])
      .find(product => product.querySelector('h3')?.textContent?.trim() === name)

    if (!scrollContainer || !card) {
      throw new Error(`Could not find the carousel or product card "${name}".`)
    }

    const containerBounds = scrollContainer.getBoundingClientRect()
    const cardBounds = card.getBoundingClientRect()
    const leftGap = Math.round(cardBounds.left - containerBounds.left)
    const rightGap = Math.round(containerBounds.right - cardBounds.right)

    const visibility: ProductVisibility = {
      fullyVisible: leftGap >= 0 && rightGap >= 0,
      leftGap,
      rightGap,
    }
    return visibility.fullyVisible ? 'fully visible' : `not fully visible: ${JSON.stringify(visibility)}`
  }, productName), {
    message: `Expected "${productName}" to be fully visible inside the product carousel.`,
  }).toBe('fully visible')
}

async function checkProductsOnPage(page: Page, path: string, initialProducts: string[] = []) {
  await page.goto(path)

  const carousel = page.locator('[data-component="ProductCarousel"]')
  const scrollContainer = carousel.getByLabel('Scroll through products using arrow keys')
  await expect(carousel).toBeVisible()
  await scrollContainer.scrollIntoViewIfNeeded()

  const productNames = await carousel.locator('[data-component="ProductCard"] h3').allTextContents()

  for (const productName of initialProducts) {
    await scrollToProduct(page, scrollContainer, productName)
  }

  for (const productName of productNames) {
    if (!initialProducts.includes(productName.trim())) {
      await scrollToProduct(page, scrollContainer, productName.trim())
    }
  }
}

const viewports: Viewport[] = [
  { width: 1440, height: 900 },
  { width: 2048, height: 1000 },
]

for (const viewport of viewports) {
  test(`scrolls every product fully into view at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await checkProductsOnPage(page, '/hospital-cover', ['Gold Comprehensive', 'Bronze Basic'])
    await checkProductsOnPage(page, '/extras-cover')
  })
}

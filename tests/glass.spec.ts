import { test, expect } from '@playwright/test'

test('keyboard shortcuts and interactive examples', async ({ page }) => {
  await page.goto('/')
  const q = page.getByRole('searchbox')
  await expect(q).toBeVisible()
  await page.keyboard.press('/')
  await expect(q).toBeFocused()
  await q.fill('India')
  await q.press('Enter')
  await expect(page.locator('table')).toBeVisible()
  await page.keyboard.press('/')
  await q.press('Escape')
  await expect(q).toHaveValue('')
  await expect(page.locator('table')).toHaveCount(0)
  await page.getByRole('button', { name: 'Check a company number' }).click()
  await page.getByRole('button', { name: 'Try this search' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody tr')).toContainText('U63241UP2023PTC100000')
})
test('glass layout stays inside phone and laptop widths', async ({ page }) => {
  await page.goto('/')
  for (const width of [320, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
    await expect(page.getByRole('searchbox')).toBeInViewport()
  }
})

test('a missing filter chunk leaves the results usable', async ({ page }) => {
  await page.route('**/Filters-*.js', (route) => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Chandika Textiles' }).click()
  await expect(
    page.getByRole('button', { name: 'Reload to restore controls' }),
  ).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(5)
})

test('release views and sample data disclosure', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByRole('searchbox')).toBeVisible()
  await expect(page.locator('header')).not.toContainText('Sample data')
  await expect(page.locator('footer')).toContainText('fictional')
  const capture = async (name: string) => {
    if (process.env.SCREENSHOTS === '1') {
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({
        path: 'docs/screenshots/' + name + '.png',
        animations: 'disabled',
      })
    }
  }
  await capture('home')
  await page.getByRole('button', { name: 'Chandika Textiles' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(5)
  await expect(page.getByRole('button', { name: /State ·/ })).toBeVisible()
  await capture('results')
  await page.getByRole('button', { name: /State ·/ }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  for (const name of ['Karnataka', 'Active', 'Name A–Z']) {
    const option = page.getByRole('button', { name, exact: true })
    await option.click()
    await expect(option).toHaveAttribute('aria-pressed', 'true')
  }
  await capture('filters')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('checkbox').first()).toBeInViewport()
  await capture('mobile')
})

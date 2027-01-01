import { test, expect, type Page } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

async function choose(page: Page, label: string, value: string) {
  await page.getByRole('button', { name: new RegExp('^' + label + ' ·') }).click()
  const wheel = page.getByRole('spinbutton', { name: label, exact: true })
  await wheel.press('Home')
  for (let i = 0; i < 11 && (await wheel.getAttribute('aria-valuetext')) !== value; i++)
    await wheel.press('ArrowDown')
  await expect(wheel).toHaveAttribute('aria-valuetext', value)
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.intro')).toBeVisible()
  await expect(page.locator('table')).toHaveCount(0)
})
test('filter recovery and refresh', async ({ page }) => {
  const q = page.getByRole('searchbox')
  await q.fill('Chandkia Textiles Pvt Ltd')
  await q.press('Enter')
  await expect(page.locator('tbody code')).toHaveCount(5)
  await expect(page.locator('tbody code').first()).toHaveText('U48131KA2018PTC181652')
  await choose(page, 'State', 'Karnataka')
  await choose(page, 'Status', 'Strike Off')
  await expect(page.getByText(/5 companies match outside/)).toBeVisible()
  await page.getByText('Clear filters').click()
  await expect(q).toHaveValue('Chandkia Textiles Pvt Ltd')
  await choose(page, 'State', 'Karnataka')
  await choose(page, 'Status', 'Active')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.reload()
  await page.getByRole('button', { name: 'Chandika Textiles' }).click()
  await expect(page.getByRole('button', { name: 'Status · Active' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'State · Karnataka' })).toBeVisible()
})
test('aliases, CIN warning and safe unsupported input', async ({ page }) => {
  const q = page.getByRole('searchbox')
  await q.fill('Harbourly Electricals Private Limited')
  await q.press('Enter')
  await expect(page.locator('tbody tr').nth(1)).toContainText(
    'Formerly Harbourly Electricals Private Limited',
  )
  await q.fill('U63241UP2023PTC100001')
  await expect(page.getByText('Possible CIN match')).toBeVisible()
  await expect(q).toHaveValue('U63241UP2023PTC100001')
  await q.fill('!!!')
  await expect(page.locator('.empty')).toContainText('distinctive')
  await q.fill('x'.repeat(5000))
  await expect(page.locator('.empty')).toContainText('120 characters')
  await q.fill('zzzzzzzz')
  await expect(page.locator('.empty')).toContainText('No matches')
  const requests: string[] = []
  page.on('request', (r) => requests.push(r.url()))
  await q.fill('27ABCDE1234F1Z5')
  await expect(page.locator('.empty')).toContainText('GST')
  expect(page.url()).not.toContain('ABCDE')
  expect(requests).toEqual([])
  await page.locator('.empty button').click()
  await expect(q).toBeFocused()
})
test('compare across queries, keyboard and copy', async ({ page, context }) => {
  await page.getByRole('button', { name: 'Everline Foods' }).click()
  const checkbox = page.getByRole('checkbox')
  await checkbox.first().check()
  await page.getByRole('searchbox').fill('Chandika')
  await checkbox.first().check()
  await checkbox.nth(1).check()
  await expect(checkbox.nth(2)).toBeDisabled()
  const button = page.locator('.compare')
  await button.click()
  await expect(page.locator('article')).toHaveCount(3)
  await page.getByText('Remove').first().click()
  await expect(page.locator('article')).toHaveCount(2)
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
  await context.grantPermissions(['clipboard-write', 'clipboard-read'])
  await page.locator('.number button').first().click()
  await expect(page.getByText('Copied')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    await page.locator('code').first().textContent(),
  )
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await page.locator('.number button').nth(1).click()
  await expect(page.getByText(/copy manually/)).toBeVisible()
})
test('all pages, sort and reset', async ({ page }) => {
  await page.getByRole('searchbox').fill('India')
  await page.getByRole('searchbox').press('Enter')
  const total = parseInt((await page.locator('h2').textContent())!)
  expect(total).toBeGreaterThan(20)
  const pages = Math.ceil(total / 20)
  const all = []
  for (let i = 1; i <= pages; i++) {
    await expect(page.getByText('Page ' + i + ' of ' + pages, { exact: true })).toBeVisible()
    all.push(...(await page.locator('code').allTextContents()))
    if (i < pages) await page.getByText('Next', { exact: true }).click()
  }
  expect(new Set(all).size).toBe(total)
  await choose(page, 'Sort by', 'Highest capital')
  await expect(page.getByText('Page 1 of ' + pages)).toBeVisible()
  const amounts = (await page.locator('tbody td:last-child').allTextContents()).map((v) =>
    Number(v.replace(/\D/g, '')),
  )
  expect(amounts).toEqual([...amounts].sort((a, b) => b - a))
  await choose(page, 'Sort by', 'Oldest first')
  const dates = (await page.locator('tbody td:nth-child(4)').allTextContents()).map((d) =>
    Date.parse(d),
  )
  expect(dates).toEqual([...dates].sort((a, b) => a - b))
})
test('data failure and retry', async ({ page }) => {
  await page.route('**/companies.csv', (r) => r.abort(), { times: 1 })
  await page.reload()
  await page.getByText('Retry').click()
  await expect(page.locator('.intro')).toBeVisible()
  await expect(page.locator('table')).toHaveCount(0)
})
for (const width of [320, 375, 430, 768, 1024, 1440]) {
  test('layout ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.getByRole('searchbox').fill('India')
    await page.getByRole('searchbox').press('Enter')
    await choose(page, 'State', 'Maharashtra')
    await choose(page, 'Status', 'Under Liquidation')
    for (const selector of ['body', 'code', '.wheel-trigger', 'td', 'header']) {
      const overflow = await page
        .locator(selector)
        .evaluateAll((nodes) =>
          nodes
            .filter((n) => n.scrollWidth > n.clientWidth + 1)
            .map((n) => n.outerHTML.slice(0, 70)),
        )
      expect(overflow).toEqual([])
    }
    await page.getByText('Clear filters').click()
    await page.getByRole('searchbox').fill('Chandika')
    await page.getByRole('checkbox').first().check()
    await page.getByRole('checkbox').nth(1).check()
    await page.locator('.compare').click()
    expect(await page.locator('dialog').evaluate((n) => n.scrollWidth <= n.clientWidth)).toBe(true)
  })
}
test('accessibility audit', async ({ page }) => {
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 800 })
    await page.getByRole('button', { name: 'FirmIndex home' }).click()
    await page.locator('.intro').evaluate(async (node) => {
      await Promise.all(node.getAnimations({ subtree: true }).map((a) => a.finished))
    })
    const homeAudit = await new AxeBuilder({ page }).analyze()
    expect(homeAudit.violations.map((v) => [v.id, v.nodes[0].failureSummary])).toEqual([])
    await page.getByRole('button', { name: 'Chandika Textiles' }).click()
    // Measure settled colours after the results fade in, as on the homepage.
    await page.locator('.results').evaluate(async (node) => {
      await Promise.all(node.getAnimations({ subtree: true }).map((a) => a.finished))
    })
    const audit = await new AxeBuilder({ page }).analyze()
    expect(audit.violations.map((v) => [v.id, v.nodes[0].failureSummary])).toEqual([])
  }
})
test('touch search, copy fallback layout and short screens', async ({ browser }) => {
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 375, height: 670 },
  })
  await page.goto(String(test.info().project.use.baseURL))
  await page.getByRole('searchbox').tap()
  await page.getByRole('searchbox').fill('Everline Foods Pvt Ldt')
  await page.getByRole('button', { name: 'Search', exact: true }).tap()
  await expect(page.locator('tbody tr').first()).toContainText('Quillon Agro India Private Limited')
  await expect(page.locator('tbody tr').first()).toContainText('Close former name match')
  await page.getByRole('checkbox').first().tap()
  await page.locator('.compare').tap()
  await page.getByLabel('Close comparison').tap()
  await page.getByLabel('Clear search').tap()
  await expect(page.getByRole('searchbox')).toHaveValue('')
  await page.close()
})
test('warm browser response time to second animation frame', async ({ page }) => {
  await page.getByRole('button', { name: 'Chandika Textiles' }).click()
  const times = await page.evaluate(async () => {
    const field = document.querySelector('input')!
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    const samples = []
    for (let i = 0; i < 55; i++) {
      const start = performance.now()
      setter.call(
        field,
        [
          'Chandkia Textiles',
          'Harbourly Electricals',
          'Everline Foods Pvt Ldt',
          'U63241UP2023PTC100001',
          'India',
        ][i % 5],
      )
      field.dispatchEvent(new Event('input', { bubbles: true }))
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      )
      if (i >= 5) samples.push(performance.now() - start)
    }
    return samples.sort((a, b) => a - b)
  })
  console.log('50 browser queries, p95 ms including two frames', times[47])
  await expect(page.locator('table')).toBeVisible()
})
test('home only shows data after an intentional search', async ({ page }) => {
  const q = page.getByRole('searchbox')
  await q.fill('   ')
  await q.press('Enter')
  await expect(page.getByText(/start searching/)).toBeVisible()
  await q.fill('Chandika Textiles')
  await expect(page.locator('table')).toHaveCount(0)
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(page.locator('tbody tr')).toHaveCount(5)
  await page.getByLabel('Clear search').click()
  await expect(page.locator('table')).toHaveCount(0)
  await expect(q).toBeFocused()
  await page.getByRole('button', { name: 'Everline Foods' }).click()
  await expect(page.locator('tbody tr').first()).toContainText('Quillon Agro')
})
test('reduced motion and unavailable WebGL still allow a search', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null })
  })
  await page.reload()
  await expect(page.locator('.wave')).not.toHaveClass(/ready/)
  await expect(page.locator('.intro h1')).toHaveCSS('animation-name', 'none')
  await page.getByRole('button', { name: 'Manthan Logistics' }).click()
  await expect(page.locator('table')).toBeVisible()
})

test('wheels cancel, default tick sound, reset and mouse wheel', async ({ page }) => {
  await page.getByRole('button', { name: 'Chandika Textiles' }).click()
  const trigger = page.getByRole('button', { name: /^State ·/ })
  await trigger.click()
  await expect(page.getByRole('switch')).toHaveCount(0)
  await page.evaluate(() => {
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args)
      if (this.buffer?.length) document.body.dataset.tickPlayed = 'true'
    }
  })
  const wheel = page.getByRole('spinbutton', { name: 'State', exact: true })
  await wheel.hover()
  await page.mouse.wheel(0, 85)
  await expect(page.locator('body')).toHaveAttribute('data-tick-played', 'true')
  await expect(wheel).toHaveAttribute('aria-valuetext', 'Delhi')
  await page.keyboard.press('Escape')
  await expect(trigger).toHaveText('All states')
  await expect(page.locator('tbody tr')).toHaveCount(5)
  await choose(page, 'State', 'Karnataka')
  await trigger.click()
  await page.getByText('Reset', { exact: true }).click()
  await page.getByText('Apply', { exact: true }).click()
  await expect(page.locator('tbody tr')).toHaveCount(5)
})
test('touch row selection and full mobile labels', async ({ browser }) => {
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 650 },
  })
  await page.goto(String(test.info().project.use.baseURL))
  await page.getByText('Chandika Textiles', { exact: true }).tap()
  await page.getByRole('button', { name: /^Status ·/ }).tap()
  const w = page.getByRole('spinbutton', { name: 'Status' })
  const rect = await w.boundingBox()
  await w.tap({ position: { x: rect!.width / 2, y: rect!.height / 2 + 40 } })
  await expect(w).toHaveAttribute('aria-valuetext', 'Active')
  await expect(page.locator('dialog')).toBeVisible()
  expect(await page.locator('dialog').evaluate((n) => n.scrollWidth <= n.clientWidth)).toBe(true)
  await page.getByText('Apply', { exact: true }).tap()
  await expect(page.locator('tbody tr')).toHaveCount(3)
  await page.close()
})
test('reduced motion filter buttons', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await page.getByRole('button', { name: 'Chandika Textiles' }).click()
  await page.getByRole('button', { name: /^State ·/ }).click()
  await page.getByRole('button', { name: 'Karnataka', exact: true }).click()
  await page.getByRole('button', { name: 'Active', exact: true }).click()
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
})
test('glass picker step buttons move one row and preserve long labels', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.getByRole('button', { name: 'Chandika Textiles' }).click()
  await page.getByRole('button', { name: /^State ·/ }).click()
  const next = page.getByRole('button', { name: 'Next State', exact: true })
  const wheel = page.getByRole('spinbutton', { name: 'State', exact: true })
  for (let i = 0; i < 5; i++) await next.click()
  await expect(wheel).toHaveAttribute('aria-valuetext', 'Maharashtra')
  await expect(wheel.locator('[data-center]')).toHaveText('Maharashtra')
  const clipped = await page
    .locator('.drum li')
    .evaluateAll((nodes) =>
      nodes.filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent),
    )
  expect(clipped).toEqual([])
  await page.getByRole('button', { name: 'Previous State', exact: true }).click()
  await expect(wheel).toHaveAttribute('aria-valuetext', 'Kerala')
})
for (const width of [320, 1440]) {
  test('pagination at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 })
    const q = page.getByRole('searchbox')
    await q.fill('India')
    await q.press('Enter')
    const pager = page.getByRole('navigation', { name: 'Results pages' })
    const previous = pager.getByRole('button', { name: 'Previous' })
    const next = pager.getByRole('button', { name: 'Next' })
    await expect(previous).toBeDisabled()
    const pages = Math.ceil(parseInt(await page.locator('h2').innerText()) / 20)
    const startingCin = await page.locator('tbody code').first().innerText()
    await pager.getByRole('button', { name: 'Go to page ' + pages, exact: true }).click()
    await expect(next).toBeDisabled()
    await expect(pager.locator('[aria-current=page]')).toHaveText(String(pages))
    await expect(page.locator('tbody code').first()).not.toHaveText(startingCin)
    await previous.click()
    await expect(pager.locator('[aria-current=page]')).toHaveText(String(pages - 1))
    expect(await pager.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
    await q.fill('Agro')
    await expect(pager.locator('[aria-current=page]')).toHaveText('1')
    await q.fill('Chandika Textiles')
    await expect(pager).toHaveCount(0)
  })
}

test('PDF downloads include every page or only the chosen company', async ({ page }) => {
  const { PDFDocument } = await import('pdf-lib')
  const q = page.getByRole('searchbox')
  await q.fill('India')
  await q.press('Enter')
  const all = page.locator('.report-all button')
  await expect(all).toBeVisible()
  const total = parseInt(await page.locator('h2').innerText())
  expect(total).toBeGreaterThan(20)
  async function download(selector: string, name: string, pages: number) {
    const pending = page.waitForEvent('download')
    await page.locator(selector).first().click()
    const file = await pending
    expect(file.suggestedFilename()).toBe('FirmIndex-' + name + '.pdf')
    const stream = await file.createReadStream()
    const doc = await PDFDocument.load(await stream.toArray().then(chunks => Buffer.concat(chunks)))
    expect(doc.getPageCount()).toBe(pages)
  }
  await download('.report-all button', 'results-' + total, Math.ceil(total / 4))
  await choose(page, 'State', 'Maharashtra')
  const filtered = parseInt(await page.locator('h2').innerText())
  expect(filtered).toBeLessThan(total)
  await download('.report-all button', 'results-' + filtered, Math.ceil(filtered / 4))
  await download('.report-one button', await page.locator('tbody code').first().innerText(), 1)
  await q.fill('zzzzzzzz')
  await expect(all).toHaveCount(0)
})

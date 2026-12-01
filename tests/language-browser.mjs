import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
try {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    await page.route('**/v1/**', route => route.fulfill({ status: 401, json: {} }))
    await page.goto('http://127.0.0.1:' + server.httpServer.address().port)
    await page.getByPlaceholder('搜索示例').fill('test')
    await page.getByRole('button', { name: 'Switch to English' }).click()
    assert.equal(await page.getByPlaceholder('Search samples').inputValue(), 'test')
    await page.reload()
    await page.getByRole('button', { name: '切换到中文' }).waitFor()
    assert.equal(await page.locator('html').getAttribute('lang'), 'en')
    assert.equal(await page.title(), 'Discover games · TomCat')
    await page.getByRole('link', { name: 'Community', exact: true }).first().click()
    await page.getByRole('heading', { name: /Creator community/ }).waitFor()
    await page.setViewportSize({ width: 375, height: 780 })
    assert.equal(await page.locator('html').evaluate(el => el.scrollWidth <= innerWidth), true)
    await page.getByRole('button', { name: '切换到中文' }).click()
    await page.getByRole('heading', { name: /创作者社区/ }).waitFor()
    assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN')
    console.log('Passed language switching, form state, reload, navigation and mobile layout')
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}

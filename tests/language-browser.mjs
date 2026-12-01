import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import engineLock from '../engine.lock.json' with { type: 'json' }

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
    await page.getByRole('button', { name: 'Open my account' }).click()
    await page.getByRole('button', { name: 'Sign in / Register' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.locator('input[type="email"]').fill('player@example.com')
    await dialog.locator('input[type="password"]').fill('invalid-password')
    await dialog.getByRole('button', { name: 'Sign in', exact: true }).click()
    await dialog.getByRole('alert').filter({ hasText: 'Incorrect email or password.' }).waitFor()
    await page.route('**/v1/auth/register', route => route.fulfill({
      status: 409, json: { error: '邮箱已被使用，请登录。' },
    }))
    await dialog.getByRole('button', { name: 'Switch to registration' }).click()
    await dialog.locator('input[type="password"]').fill('registration-test')
    await dialog.getByRole('button', { name: 'Send code', exact: true }).click()
    await dialog.getByRole('alert').filter({ hasText: 'This email is already in use.' }).waitFor()
    await dialog.getByRole('button', { name: 'Close dialog' }).click()
    await page.getByRole('link', { name: 'Community', exact: true }).first().click()
    await page.getByRole('heading', { name: /Creator community/ }).waitFor()
    await page.getByRole('alert').filter({ hasText: 'Please sign in first.' }).waitFor()
    await page.route('**/v1/community/topics?**', route => route.fulfill({
      status: 429, json: { error: '操作过于频繁，请稍后重试。' },
    }))
    await page.getByRole('button', { name: 'Retry' }).click()
    await page.getByRole('alert').filter({ hasText: 'Too many requests. Try again later.' }).waitFor()
    await page.setViewportSize({ width: 375, height: 780 })
    assert.equal(await page.locator('html').evaluate(el => el.scrollWidth <= innerWidth), true)
    await page.getByRole('button', { name: '切换到中文' }).click()
    await page.getByRole('heading', { name: /创作者社区/ }).waitFor()
    assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN')
    await page.getByRole('alert').filter({ hasText: '操作过于频繁，请稍后重试。' }).waitFor()
    await page.route('**/v1/games/published/test', route => route.fulfill({
      json: { id: 'test', title: '测试作品', engineCommit: engineLock.commit },
    }))
    await page.route('**/v1/games/published/test/package', route => route.fulfill({ status: 503 }))
    await page.goto(new URL('/play/test', page.url()).href)
    await page.getByRole('alert').filter({ hasText: '游戏包下载失败（HTTP 503）' }).waitFor()
    await page.getByRole('button', { name: 'Switch to English' }).click()
    await page.getByRole('alert').filter({ hasText: 'Game package download failed (HTTP 503).' }).waitFor()
    console.log('Passed language switching, mobile layout and localized account, community and player errors')
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}

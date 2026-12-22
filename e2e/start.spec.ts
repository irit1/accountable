import { spawnSync } from 'node:child_process'
import { test, expect, testDatabase } from './fixtures'

test('isolated startup serves the sample data and frontend', async ({ page, request }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()

  await expect(page.locator('.page-header time')).toBeVisible()
  const dashboard = await (await request.get('/api/dashboard')).json()
  expect(dashboard.open_totals.count).toBe(24)
  expect(dashboard.months).toHaveLength(12)
  expect((await (await request.get('/api/organizations')).json()).items).toHaveLength(20)
})

test('port collision fails without attaching to or replacing the existing service', async ({ request }) => {
  const result = spawnSync(process.execPath, ['scripts/dev.mjs'], {
    env: { ...process.env, ACCOUNTABLE_DB: testDatabase(), ACCOUNTABLE_FRONTEND_PORT: '5199', ACCOUNTABLE_BACKEND_PORT: '8799' },
    encoding: 'utf8', timeout: 15_000,
  })
  expect(result.status).not.toBe(0)
  expect(result.stderr).toContain('port')
  expect((await request.get('/api/meta')).ok()).toBe(true)
})

test('navigation, browser history and unknown record or route fallback', async ({page,observeBrowser}) => {
  observeBrowser.allow(/404/)
  await page.goto('/')
  const navigation=page.getByRole('navigation',{name:'Main navigation'})
  await expect(navigation.getByRole('link')).toHaveCount(5)
  await navigation.getByRole('link',{name:'Organizations'}).click()
  await page.getByRole('textbox',{name:'Search organizations'}).fill('Horizon Works')
  await page.getByRole('link',{name:'Horizon Works',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Horizon Works'})).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('textbox',{name:'Search organizations'})).toHaveValue('Horizon Works')
  await page.goForward()
  await expect(page.getByRole('heading',{name:'Horizon Works'})).toBeVisible()
  for (const section of ['Contacts','Deals','Pipeline']) {
    await navigation.getByRole('link',{name:section,exact:true}).click()
    await expect(page.getByRole('heading',{name:section,exact:true})).toBeVisible()
  }
  await navigation.getByRole('link',{name:'Dashboard',exact:true}).click()
  await expect(page.getByTestId('dashboard-value')).toBeVisible()
  await page.goto('/deals/999999999')
  await expect(page.getByRole('heading',{name:'Record not found'})).toBeVisible()
  await page.goto('/deals/not-a-number')
  await expect(page.getByRole('heading',{name:'Record not found'})).toBeVisible()
  await page.goto('/unknown-route')
  await expect(page.getByRole('heading',{name:'Page not found'})).toBeVisible()
})

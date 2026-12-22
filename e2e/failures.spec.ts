import { test, expect, resetFixture } from './fixtures'
import { dragTo } from './drag'

test('rejected optimistic move restores exact persisted board and history', async ({page,request,observeBrowser}) => {
  observeBrowser.allow(/409/)
  resetFixture('empty')
  const org = await (await request.post('/api/organizations',{data:{name:'Failure Company'}})).json()
  const row = await (await request.post('/api/deals',{data:{name:'Rejected Move',organization_id:org.id,value_cents:'12501',expected_close_date:'2027-01-03'}})).json()
  await page.goto('/pipeline')
  await expect(page.getByTestId('pipeline-expected')).toHaveText('$12.50')
  await page.route(`**/api/deals/${row.id}/move`, async route => {
    await new Promise(resolve => setTimeout(resolve,700))
    await route.fulfill({status:409,contentType:'application/json',body:JSON.stringify({error:{code:'stale_stage',message:'This deal has moved. Refresh the pipeline.',fields:{}}})})
  })
  await dragTo(page,'Rejected Move','qualified',0)
  await expect(page.getByTestId('pipeline-expected')).toHaveText('$31.25')
  await expect(page.getByText('This deal has moved. Refresh the pipeline.',{exact:true}).first()).toBeVisible()
  await expect(page.getByTestId('pipeline-expected')).toHaveText('$12.50')
  await expect(page.getByTestId('column-new').getByRole('link',{name:'Rejected Move'})).toBeVisible()
  const actual = await (await request.get(`/api/deals/${row.id}`)).json()
  expect(actual.record.stage).toBe('new')
  expect(actual.timeline).toHaveLength(0)
})

test('dashboard failed refresh retains data and retry recovers; rejected form retains input', async ({page,request,observeBrowser}) => {
  observeBrowser.allow(/503|422/)
  await page.goto('/')
  const total = page.getByTestId('dashboard-value')
  await expect(total).toBeVisible()
  const previous = await total.textContent()
  let unavailable = true
  await page.route('**/api/dashboard',route=> unavailable
    ? route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{code:'unavailable',message:'Check that Accountable is running and try again.'}})})
    : route.continue())
  await page.getByRole('navigation').getByRole('link',{name:'Organizations'}).click()
  // Allow the cached report to become stale before returning to it.
  await page.waitForTimeout(5100)
  await page.getByRole('navigation').getByRole('link',{name:'Dashboard',exact:true}).click()
  await expect(page.getByRole('alert')).toContainText('Displayed data may be out of date.')
  await expect(total).toHaveText(previous!)
  unavailable=false
  await page.getByRole('button',{name:'Retry'}).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.getByRole('navigation').getByRole('link',{name:'Organizations'}).click()
  await page.route('**/api/organizations',route=>route.request().method()==='POST'
    ? route.fulfill({status:422,contentType:'application/json',body:JSON.stringify({error:{code:'invalid_input',message:'Save rejected.',fields:{name:'Check the name.'}}})})
    : route.continue())
  const before = (await (await request.get('/api/organizations')).json()).items.length
  await page.getByRole('button',{name:'Add organization'}).click()
  await page.getByLabel(/^Name/).fill('Retained rejected input')
  await page.getByRole('button',{name:'Save changes'}).click()
  await expect(page.getByText('Save rejected.',{exact:true})).toBeVisible()
  await expect(page.getByLabel(/^Name/)).toHaveValue('Retained rejected input')
  await page.getByRole('button',{name:'Cancel'}).click()
  expect((await (await request.get('/api/organizations')).json()).items.length).toBe(before)
})

test('unavailable first load has Retry and no misleading empty list', async ({page,observeBrowser}) => {
  observeBrowser.allow(/503/)
  let unavailable = true
  await page.route('**/api/contacts',route=>unavailable
    ? route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{code:'unavailable',message:'Check that Accountable is running and try again.'}})})
    : route.continue())
  await page.goto('/contacts')
  await expect(page.getByRole('alert')).toContainText('Check that Accountable is running')
  await expect(page.getByText('No contacts yet.')).toHaveCount(0)
  unavailable=false
  await page.getByRole('button',{name:'Retry'}).click()
  await expect(page.getByRole('row')).toHaveCount(51)
})

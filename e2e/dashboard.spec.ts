import type { APIRequestContext, Page } from '@playwright/test'
import { expect, test, resetFixture } from './fixtures'
import { dragTo } from './drag'
import { save } from './ui'

async function createDeal(request: APIRequestContext, organization_id: number, name: string, stage: string, value_cents: string) {
  const response = await request.post('/api/deals',{data:{name,organization_id,stage,value_cents,...(['won','lost'].includes(stage)?{}:{expected_close_date:'2027-01-03'})}})
  expect(response.ok()).toBe(true)
  return response.json()
}

async function dashboard(page: Page) {
  await page.getByRole('navigation').getByRole('link',{name:'Dashboard',exact:true}).click()
  await expect(page.getByTestId('dashboard-value')).toBeVisible()
}

async function pipeline(page: Page) {
  await page.getByRole('link',{name:'View pipeline'}).click()
  await expect(page.getByTestId('pipeline-value')).toBeVisible()
}

test('dashboard reporting follows forward, backward, close, reopen, correction and deletion', async ({page,request}) => {
  resetFixture('empty')
  const org = await (await request.post('/api/organizations',{data:{name:'Reporting Company'}})).json()
  const a = await createDeal(request,org.id,'Report A','new','10000')
  const b = await createDeal(request,org.id,'Report B','proposal','25000')
  await createDeal(request,org.id,'Report Won','won','50000')
  await createDeal(request,org.id,'Report Lost','lost','5000')
  await page.goto('/')
  await expect(page.getByTestId('dashboard-value')).toHaveText('$350.00')
  await expect(page.getByTestId('dashboard-expected')).toHaveText('$135.00')
  await expect(page.getByTestId('funnel-new')).toHaveText(/\$900\.00/)
  await expect(page.getByTestId('funnel-qualified')).toHaveAttribute('aria-label','Qualified, 2 deals, $750.00')
  await expect(page.getByTestId('funnel-won')).toHaveAttribute('aria-label','Won, 1 deal, $500.00')
  await page.getByText('Monthly revenue values').click()
  await expect(page.getByRole('table',{name:'Monthly revenue values'}).getByRole('row')).toHaveCount(13)
  await pipeline(page)
  await expect(page.getByTestId('pipeline-value')).toHaveText('$350.00')
  await dragTo(page,'Report A','negotiation',0)
  await expect(page.getByTestId('pipeline-expected')).toHaveText('$200.00')
  await expect.poll(async () => (await (await request.get('/api/deals/'+a.id)).json()).record.stage).toBe('negotiation')
  await dashboard(page)
  await expect(page.getByTestId('funnel-negotiation')).toHaveText(/\$600\.00/)
  await expect(page.getByTestId('dashboard-expected')).toHaveText('$200.00')
  await pipeline(page)
  await dragTo(page,'Report A','qualified',0)
  await expect.poll(async () => (await (await request.get('/api/deals/'+a.id)).json()).record.stage).toBe('qualified')
  await dragTo(page,'Report A','lost',1)
  await expect.poll(async () => (await (await request.get('/api/deals/'+a.id)).json()).record.stage).toBe('lost')
  await dashboard(page)
  await expect(page.getByTestId('dashboard-value')).toHaveText('$250.00')
  await expect(page.getByTestId('funnel-negotiation')).toHaveText(/\$600\.00/)
  await pipeline(page)
  await dragTo(page,'Report B','won',1)
  await expect.poll(async () => (await (await request.get('/api/deals/'+b.id)).json()).record.stage).toBe('won')
  await dashboard(page)
  await expect(page.getByTestId('dashboard-value')).toHaveText('$0.00')
  await expect(page.getByTestId('funnel-won')).toHaveText(/\$750\.00/)
  await pipeline(page)
  await page.getByRole('link',{name:'Report B',exact:true}).click()
  await page.getByRole('button',{name:'Edit deal'}).click()
  const today = (await (await request.get('/api/meta')).json()).today as string
  const previous = new Date(today+'T12:00:00Z')
  previous.setUTCDate(1)
  previous.setUTCMonth(previous.getUTCMonth()-1)
  const correctedDate = previous.toISOString().slice(0,10)
  await page.getByLabel(/^Actual close date/).fill(correctedDate)
  await save(page)
  await dashboard(page)
  const afterCorrection = await (await request.get('/api/dashboard')).json()
  expect(afterCorrection.months.find((row:{month:string})=>row.month===correctedDate.slice(0,7)).won_revenue_cents).toBe('25000')
  await expect(page.getByTestId('funnel-won')).toHaveText(/\$750\.00/)
  await pipeline(page)
  let releaseResponse!: () => void
  const responseGate = new Promise<void>(resolve => { releaseResponse = resolve })
  await page.route(`**/api/deals/${b.id}/move`, async route => {
    const response = await route.fetch()
    await responseGate
    await route.fulfill({response})
  }, {times:1})
  try {
    await dragTo(page,'Report B','proposal',0)
    await page.getByLabel(/^Expected close date/).fill('2027-03-01')
    await page.getByRole('button',{name:'Reopen deal',exact:true}).click()
    await expect.poll(async () => (await (await request.get('/api/deals/'+b.id)).json()).record.stage).toBe('proposal')
    await page.getByRole('link',{name:'Report B',exact:true}).click()
    await expect(page.getByRole('button',{name:'Edit deal'})).toBeDisabled()
  } finally { releaseResponse() }
  await page.getByRole('button',{name:'Edit deal'}).click()
  await expect(page.getByLabel(/^Stage/)).toHaveValue('proposal')
  await page.getByLabel(/^Value/).fill('300.00')
  await save(page)
  const edited = await (await request.get('/api/deals/'+b.id)).json()
  expect(edited.record).toMatchObject({stage:'proposal', value_cents:'30000', actual_close_date:null, expected_close_date:'2027-03-01'})
  expect(edited.timeline.filter((row:{type:string})=>row.type==='stage_change')).toHaveLength(2)
  const stageEvent = page.locator('.timeline-entry').filter({hasText:'Moved from Proposal to Won'})
  await stageEvent.getByRole('button',{name:'Delete',exact:true}).click()
  await page.getByRole('alertdialog').getByRole('button',{name:'Delete',exact:true}).click()
  await expect(stageEvent.getByText('Deleted',{exact:true})).toBeVisible()
  await dashboard(page)
  await expect(page.getByTestId('dashboard-value')).toHaveText('$300.00')
  await expect(page.getByTestId('funnel-won')).toHaveText(/\$800\.00/)
  await pipeline(page)
  await page.getByRole('link',{name:'Report B',exact:true}).click()
  await page.getByRole('button',{name:'Delete deal'}).click()
  await page.getByRole('alertdialog').getByRole('button',{name:'Delete',exact:true}).click()
  await expect(page).toHaveURL(/\/deals$/)
  await dashboard(page)
  await expect(page.getByTestId('funnel-won')).toHaveText(/\$500\.00/)
  await expect(page.getByTestId('dashboard-value')).toHaveText('$0.00')
})

test('dashboard tasks and feed update after edits, completion and deletion, including deleted parents and zero data', async ({page,request}) => {
  resetFixture('empty')
  const org = await (await request.post('/api/organizations',{data:{name:'Tasks Company'}})).json()
  const person = await (await request.post('/api/contacts',{data:{name:'Tasks Person',organization_id:org.id}})).json()
  const deal = await (await request.post('/api/deals',{data:{name:'Tasks Deal',organization_id:org.id,main_contact_id:person.id,value_cents:'5',expected_close_date:'2027-01-01'}})).json()
  const today = (await (await request.get('/api/meta')).json()).today as string
  const offset = (days:number) => {const date=new Date(today+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+days);return date.toISOString().slice(0,10)}
  for (let index=0; index<11; index++) await request.post('/api/activities',{data:{description:`Feed ${index}`,deal_id:deal.id}})
  const tasks = []
  for (const [description,days] of [['Overdue task',-1],['Today task',0],['Upcoming task',2]] as const) {
    tasks.push(await (await request.post('/api/activities',{data:{description,deal_id:deal.id,follow_up_date:offset(days)}})).json())
  }
  await request.delete('/api/contacts/'+person.id)
  await page.goto('/')
  await expect(page.locator('.task-card h3')).toHaveText(['Overdue task','Today task','Upcoming task'])
  await expect(page.locator('.feed-entry')).toHaveCount(10)
  await expect(page.getByTestId('task-'+tasks[0].id).getByRole('link',{name:/Tasks Person.*Deleted/})).toBeVisible()
  await page.getByTestId('task-'+tasks[0].id).getByRole('button',{name:'Mark done'}).click()
  await expect(page.getByTestId('task-'+tasks[0].id)).toHaveCount(0)
  await page.getByTestId('task-'+tasks[1].id).getByRole('button',{name:'Edit',exact:true}).click()
  await page.getByLabel(/^Description/).fill('Today edited')
  await save(page)
  await expect(page.getByTestId('task-'+tasks[1].id)).toHaveText(/Today edited/)
  await page.getByTestId('task-'+tasks[2].id).getByRole('button',{name:'Delete',exact:true}).click()
  await page.getByRole('alertdialog').getByRole('button',{name:'Delete',exact:true}).click()
  await expect(page.getByTestId('task-'+tasks[2].id)).toHaveCount(0)
  await expect(page.getByTestId('feed-'+tasks[2].id)).toHaveCount(0)
  const retained = (await (await request.get('/api/deals/'+deal.id)).json()).timeline
  expect(retained.find((row:{id:number})=>row.id===tasks[2].id).deleted_at).toBeTruthy()
  resetFixture('empty')
  await page.reload()
  await expect(page.getByTestId('dashboard-value')).toHaveText('$0.00')
  await expect(page.getByText('No outstanding follow-ups.')).toBeVisible()
  await expect(page.getByText('No recent activities.')).toBeVisible()
  await expect(page.locator('.funnel-step')).toHaveCount(5)
})

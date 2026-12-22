import type { APIRequestContext } from '@playwright/test'
import { test, expect, resetFixture } from './fixtures'
import { choose, save } from './ui'

import { dragTo } from './drag'

async function makeDeal(request: APIRequestContext, org: number, name: string, stage: string, value: string) {
  const body = {name,organization_id:org,stage,value_cents:value,...(['won','lost'].includes(stage)?{}:{expected_close_date:'2026-01-01'})}
  const response = await request.post('/api/deals',{data:body})
  expect(response.ok()).toBe(true)
  return response.json()
}
async function stageOrder(request: APIRequestContext, stage: string) {
  const board = await (await request.get('/api/pipeline')).json()
  return board.columns.find((column:{stage:string}) => column.stage===stage).items.map((row:{name:string}) => row.name)
}

test('card content opens details and only the drag handle moves the card', async ({page,request}) => {
  resetFixture('empty')
  const org = await (await request.post('/api/organizations',{data:{name:'Handle Company'}})).json()
  const row = await makeDeal(request,org.id,'Handle example','qualified','12501')
  await page.goto('/pipeline')
  const link = page.getByRole('link',{name:'Handle example',exact:true})
  await expect(link).toHaveAttribute('draggable','false')
  expect(await link.evaluate(element => element.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true})))).toBe(false)

  const title = link.getByRole('heading',{name:'Handle example'})
  const destination = page.getByTestId('slot-proposal-0')
  const from = (await title.boundingBox())!
  const to = (await destination.boundingBox())!
  await page.mouse.move(from.x + 5, from.y + from.height / 2)
  await page.mouse.down()
  try {
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {steps:15})
    await expect(page.locator('.dragging-source, .overlay-card, .selected-slot')).toHaveCount(0)
  } finally { await page.mouse.up() }
  await expect(page).toHaveURL(/\/pipeline$/)
  expect(await stageOrder(request,'qualified')).toEqual(['Handle example'])
  expect(await stageOrder(request,'proposal')).toEqual([])

  await link.click()
  await expect(page).toHaveURL(`/deals/${row.id}`)
  await expect(page.getByRole('heading',{name:'Handle example'})).toBeVisible()
  await page.getByRole('link',{name:'Back'}).click()
  await dragTo(page,'Handle example','proposal',0)
  await expect.poll(() => stageOrder(request,'proposal')).toEqual(['Handle example'])
  const detail = await (await request.get(`/api/deals/${row.id}`)).json()
  expect(detail.timeline.filter((activity:{type:string})=>activity.type==='stage_change')).toHaveLength(1)
})

test('actual pointer insertion slots, same-column and cross-column order, keyboard move and reopen', async ({page,request}) => {
  resetFixture('empty')
  const org = await (await request.post('/api/organizations',{data:{name:'Board Company'}})).json()
  const a = await makeDeal(request,org.id,'Board A','new','5')
  const b = await makeDeal(request,org.id,'Board B','new','5')
  const c = await makeDeal(request,org.id,'Board C','qualified','12501')
  await page.goto('/pipeline')
  await expect(page.getByTestId('pipeline-expected')).toHaveText('$31.27')
  await expect(page.getByTestId(`deal-card-${a.id}`)).toContainText('Overdue')
  await dragTo(page,'Board B','new',0)
  await expect.poll(() => stageOrder(request,'new')).toEqual(['Board B','Board A'])
  await dragTo(page,'Board B','new',1)
  await expect.poll(() => stageOrder(request,'new')).toEqual(['Board A','Board B'])
  const handle = page.getByRole('button',{name:'Drag Board C'})
  let releaseResponse!: () => void
  const responseGate = new Promise<void>(resolve => { releaseResponse = resolve })
  await page.route(`**/api/deals/${c.id}/move`, async route => {
    const response = await route.fetch()
    await responseGate
    await route.fulfill({response})
  }, {times:1})
  try {
    await dragTo(page,'Board C','new',1)
    await expect.poll(() => stageOrder(request,'new')).toEqual(['Board A','Board C','Board B'])
    await expect(page.getByTestId('pipeline-expected')).toHaveText('$12.52')
    await expect(handle).toBeDisabled()
    // The following drag must wait for the browser to reconcile the saved move.
    const nextDrag = dragTo(page,'Board C','proposal',0)
    releaseResponse()
    await nextDrag
  } finally { releaseResponse() }
  await expect.poll(() => stageOrder(request,'proposal')).toEqual(['Board C'])
  await expect(page.getByTestId('pipeline-expected')).toHaveText('$62.53')
  await expect(handle).toBeEnabled()
  await handle.focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Space')
  await expect.poll(() => stageOrder(request,'negotiation')).toEqual(['Board C'])
  await expect(handle).toBeEnabled()
  await handle.focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Escape')
  await expect.poll(() => stageOrder(request,'negotiation')).toEqual(['Board C'])
  await dragTo(page,'Board C','won',0)
  await expect.poll(() => stageOrder(request,'won')).toEqual(['Board C'])
  await expect(page.getByTestId('pipeline-expected')).toHaveText('$0.02')
  await dragTo(page,'Board C','new',0)
  await expect(page.getByRole('dialog',{name:'Reopen deal'})).toBeVisible()
  await page.getByRole('button',{name:'Reopen deal',exact:true}).click()
  await expect(page.getByText('Choose a new expected close date.')).toBeVisible()
  await page.getByRole('button',{name:'Cancel',exact:true}).click()
  await expect.poll(() => stageOrder(request,'won')).toEqual(['Board C'])
  await dragTo(page,'Board C','new',0)
  await page.getByLabel(/^Expected close date/).fill('2027-01-03')
  await page.getByRole('button',{name:'Reopen deal',exact:true}).click()
  await expect.poll(() => stageOrder(request,'new')).toEqual(['Board C','Board A','Board B'])
  await page.reload()
  await expect(page.getByTestId('pipeline-expected')).toHaveText('$12.52')
  const detail = await (await request.get(`/api/deals/${c.id}`)).json()
  expect(detail.record.stage).toBe('new')
  expect(detail.record.actual_close_date).toBeNull()
  expect(detail.record.expected_close_date).toBe('2027-01-03')
  expect(detail.timeline.filter((row:{type:string})=>row.type==='stage_change')).toHaveLength(5)
  expect((await (await request.get(`/api/deals/${b.id}`)).json()).timeline).toHaveLength(0)
})

test('each column adds with stage defaults and closed probabilities', async ({page,request}) => {
  resetFixture('empty')
  await request.post('/api/organizations',{data:{name:'Add in Stage Company'}})
  await page.goto('/pipeline')
  for (const stage of ['New','Qualified','Proposal','Negotiation','Won','Lost']) {
    await page.getByRole('button',{name:`Add deal in ${stage}`}).click()
    await expect(page.getByLabel(/^Stage/)).toHaveValue(stage.toLowerCase())
    await page.getByLabel(/^Name/).fill(`Created ${stage}`)
    await choose(page,'Organization','Add in Stage Company')
    await page.getByLabel(/^Value/).fill('100.00')
    if (!['Won','Lost'].includes(stage)) await page.getByLabel(/^Expected close date/).fill('2027-01-01')
    await save(page)
    await expect(page.getByTestId(`column-${stage.toLowerCase()}`).getByRole('link',{name:`Created ${stage}`})).toBeVisible()
  }
  expect((await (await request.get('/api/pipeline')).json()).columns.map((column:{items:{probability:number}[]})=>column.items[0].probability)).toEqual([10,25,50,75,100,0])
})

test('Lost move uses zero probability and actual close permits correction', async ({page,request}) => {
  resetFixture('empty')
  const org = await (await request.post('/api/organizations',{data:{name:'Lost Company'}})).json()
  const row = await makeDeal(request,org.id,'Lost example','negotiation','49000')
  await page.goto('/pipeline')
  await dragTo(page,'Lost example','lost',0)
  await expect.poll(() => stageOrder(request,'lost')).toEqual(['Lost example'])
  await page.getByRole('link',{name:'Lost example'}).click()
  await page.getByRole('button',{name:'Edit deal'}).click()
  await expect(page.getByLabel(/^Probability/)).toHaveValue('0')
  await page.getByLabel(/^Actual close date/).fill('2026-01-01')
  await save(page)
  const detail = await (await request.get('/api/deals/'+row.id)).json()
  expect(detail.record.actual_close_date).toBe('2026-01-01')
  expect(detail.timeline).toHaveLength(1)
})

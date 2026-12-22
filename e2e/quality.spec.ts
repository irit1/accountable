import { test, expect } from './fixtures'

test('Pipeline is usable and captures both reference viewports', async ({page}, testInfo) => {
  for (const [width,height] of [[1440,900],[1280,720]]) {
    await page.setViewportSize({width,height})
    await page.goto('/pipeline')
    await expect(page.getByRole('heading',{name:'Pipeline',exact:true})).toBeVisible()
    await expect(page.getByTestId('pipeline-value')).toBeVisible()
    await expect(page.getByRole('button',{name:'Add deal in New'})).toBeVisible()
    const board = page.locator('.board')
    const geometry = await board.evaluate(el => ({scroll:el.scrollWidth,client:el.clientWidth,columns:el.children.length}))
    expect(geometry.columns).toBe(6)
    if (width === 1280) expect(geometry.scroll).toBeGreaterThan(geometry.client)
    await page.screenshot({path:testInfo.outputPath(`pipeline-${width}.png`),fullPage:true})
    await page.getByTestId('column-won').locator('.column-cards').evaluate(el => {el.scrollTop=el.scrollHeight})
    await expect(page.getByRole('button',{name:'Add deal in Won'})).toBeVisible()
    await page.getByRole('button',{name:'Add deal in Won'}).click()
    await expect(page.getByLabel(/^Probability/)).toHaveValue('100')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
})

test('Dashboard matches reference geometry and keeps chart labels and tasks usable', async ({page},testInfo) => {
  for (const [width,height] of [[1440,900],[1280,720]]) {
    await page.setViewportSize({width,height})
    await page.goto('/')
    await expect(page.getByTestId('dashboard-value')).toBeVisible()
    await expect(page.locator('.revenue-chart svg').first()).toBeVisible()
    await expect(page.locator('.wins-chart svg').first()).toBeVisible()
    await expect(page.getByRole('heading',{name:'Follow-ups'})).toBeVisible()
    await expect(page.getByTestId('funnel-won')).toBeVisible()
    await page.screenshot({path:testInfo.outputPath('dashboard-'+width+'.png'),fullPage:true})
    const list=page.locator('.followup-list')
    await list.evaluate(el=> {el.scrollTop=el.scrollHeight})
    const last=list.locator('.task-card').last()
    await expect(last.getByRole('button',{name:'Mark done'})).toBeVisible()
    await expect(last.getByRole('button',{name:'Edit'})).toBeVisible()
    await expect(last.getByRole('button',{name:'Delete'})).toBeVisible()
  }
})

test('record screens and dialogs have keyboard focus and remain usable at both reference sizes', async ({page},testInfo) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  for (const [width,height] of [[1440,900],[1280,720]]) {
    await page.setViewportSize({width,height})
    for (const [resource,singular] of [['organizations','organization'],['contacts','contact'],['deals','deal']]) {
      await page.goto('/'+resource)
      await expect(page.getByRole('table').getByRole('row').nth(1)).toBeVisible()
      await page.screenshot({path:testInfo.outputPath(resource+'-'+width+'.png')})
      const add=page.getByRole('button',{name:'Add '+singular,exact:true})
      await add.focus()
      await page.keyboard.press('Enter')
      const dialog=page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      for (let index=0;index<10;index++) {
        await page.keyboard.press('Tab')
        expect(await dialog.evaluate(el=>el.contains(document.activeElement))).toBe(true)
      }
      const rect=await dialog.boundingBox()
      expect(rect!.height).toBeLessThanOrEqual(height)
      await page.screenshot({path:testInfo.outputPath(singular+'-form-'+width+'.png')})
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await expect(add).toBeFocused()
      expect(await add.evaluate(el=>parseFloat(getComputedStyle(el).transitionDuration))).toBeLessThan(0.001)
    }
  }
})

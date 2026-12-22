import { cpus, totalmem, platform, release, arch } from 'node:os'
import { writeFileSync } from 'node:fs'
import { test, expect, resetFixture } from './fixtures'
import { dragTo } from './drag'

type TimedWindow = Window & {
  proofTiming?: Promise<number>
  proofLongTasks?: number[]
  proofObserver?: PerformanceObserver
}

test('representative 500 active and 100 retained record workload stays within measured budgets', async ({page,browser},testInfo) => {
  test.setTimeout(180_000)
  resetFixture('performance')
  await page.goto('/')
  await expect(page.getByTestId('dashboard-value')).toBeVisible()

  const apiTimings = await page.evaluate(async () => {
    const results: Record<string,{p95:number; samples:number[]}>={}
    for (const resource of ['dashboard','organizations','contacts','deals']) {
      const url='/api/'+resource
      for (let warmup=0;warmup<2;warmup++) await (await fetch(url,{cache:'no-store'})).json()
      const samples=[]
      for (let index=0;index<20;index++) {
        const start=performance.now()
        const response=await fetch(url,{cache:'no-store'})
        if (!response.ok) throw new Error('API performance request failed')
        await response.json()
        samples.push(performance.now()-start)
      }
      const ordered=[...samples].sort((a,b)=>a-b)
      results[resource]={p95:ordered[Math.ceil(samples.length*.95)-1],samples}
    }
    return results
  })

  await page.goto('/contacts')
  await expect(page.getByRole('row')).toHaveCount(116)
  await page.evaluate(() => {
    const windowState=window as TimedWindow
    const input=document.querySelector<HTMLInputElement>('input[aria-label="Search contacts"]')!
    const body=document.querySelector('tbody')!
    windowState.proofTiming=new Promise(resolve=>{
      input.addEventListener('input',()=>{
        const start=performance.now()
        const observer=new MutationObserver(()=>{
          if(body.children.length===1 && body.textContent?.includes('Contact 42')){
            observer.disconnect()
            requestAnimationFrame(()=>resolve(performance.now()-start))
          }
        })
        observer.observe(body,{childList:true,subtree:true,characterData:true})
      },{once:true,capture:true})
    })
  })
  await page.getByRole('textbox',{name:'Search contacts'}).fill('Contact 42')
  await expect(page.getByRole('row')).toHaveCount(2)
  const searchMs=await page.evaluate(()=> (window as TimedWindow).proofTiming!)
  await page.getByRole('textbox',{name:'Search contacts'}).clear()
  await expect(page.getByRole('row')).toHaveCount(116)

  await page.evaluate(()=>{
    const state=window as TimedWindow
    const selector=document.querySelector<HTMLSelectElement>('select[aria-label="Status"]')!
    const body=document.querySelector('tbody')!
    state.proofTiming=new Promise(resolve=>{
      selector.addEventListener('change',()=>{
        const start=performance.now()
        const observer=new MutationObserver(()=>{
          if(body.children.length===0){observer.disconnect();requestAnimationFrame(()=>resolve(performance.now()-start))}
        })
        observer.observe(body,{childList:true,subtree:true})
      },{once:true,capture:true})
    })
  })
  await page.getByLabel('Status',{exact:true}).selectOption('customer')
  await expect(page.getByText('No records match your search or filters.')).toBeVisible()
  const filterMs=await page.evaluate(()=> (window as TimedWindow).proofTiming!)

  await page.evaluate(()=>{
    const state=window as TimedWindow
    state.proofTiming=new Promise(resolve=>{
      document.querySelector('nav a[href="/deals"]')!.addEventListener('click',()=>{
        const start=performance.now()
        const observer=new MutationObserver(()=>{
          const table=document.querySelector('main table tbody')
          if(document.querySelector('main h1')?.textContent==='Deals' && table && table.children.length>0){
            observer.disconnect();requestAnimationFrame(()=>resolve(performance.now()-start))
          }
        })
        observer.observe(document.querySelector('main')!,{childList:true,subtree:true})
      },{once:true,capture:true})
    })
  })
  await page.getByRole('navigation').getByRole('link',{name:'Deals',exact:true}).click()
  await expect(page.getByRole('row').nth(1)).toBeVisible()
  const navigationMs=await page.evaluate(()=> (window as TimedWindow).proofTiming!)

  await page.goto('/pipeline')
  const handle=page.getByRole('button',{name:'Drag Deal 0',exact:true})
  await expect(handle).toBeVisible()
  // Warm the actual sensor and the board's drag/cancel render before measuring.
  const source=(await handle.boundingBox())!
  await page.mouse.move(source.x+source.width/2,source.y+source.height/2)
  await page.mouse.down()
  await page.mouse.move(source.x+source.width/2+12,source.y+source.height/2+12,{steps:5})
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(page.locator('.dragging-source')).toHaveCount(0)
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await page.evaluate(()=>{
    const state=window as TimedWindow
    state.proofLongTasks=[]
    const observer=new PerformanceObserver(list=>state.proofLongTasks!.push(...list.getEntries().map(entry=>entry.duration)))
    observer.observe({type:'longtask',buffered:false})
    state.proofObserver=observer
  })
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Tracing.start',{categories:'devtools.timeline,blink.user_timing',transferMode:'ReturnAsStream'})
  const complete=new Promise<{stream?:string}>(resolve=>cdp.once('Tracing.tracingComplete',resolve))
  await dragTo(page,'Deal 0','qualified',1)
  await expect(page.getByTestId('column-qualified').getByRole('link',{name:'Deal 0',exact:true})).toBeVisible()
  await page.waitForTimeout(100)
  const longTasks=await page.evaluate(()=>{
    const state=window as TimedWindow
    state.proofObserver?.disconnect()
    return state.proofLongTasks ?? []
  })
  await cdp.send('Tracing.end')
  const {stream}=await complete
  if(stream) {
    let chunks=''
    for(;;) {
      const result=await cdp.send('IO.read',{handle:stream})
      chunks+=result.base64Encoded ? Buffer.from(result.data,'base64').toString('utf8') : result.data
      if(result.eof) break
    }
    await cdp.send('IO.close',{handle:stream})
    writeFileSync(testInfo.outputPath('pipeline-drag-trace.json'),chunks)
  }
  await cdp.detach()
  const report={
    machine:{platform:platform(),release:release(),arch:arch(),cpu:cpus()[0]?.model,logicalProcessors:cpus().length,memoryGiB:Math.round(totalmem()/2**30),chrome:browser.version()},
    viewport:{width:1440,height:900}, records:{active:500,retained:100},
    apiTimings,searchMs,filterMs,navigationMs,longTasks,maxLongTaskMs:Math.max(0,...longTasks),
  }
  writeFileSync(testInfo.outputPath('performance.json'),JSON.stringify(report,null,2))
  console.log('Performance:',JSON.stringify({...report,apiTimings:Object.fromEntries(Object.entries(apiTimings).map(([key,value])=>[key,{p95:value.p95}]))}))
  for (const [resource,timing] of Object.entries(apiTimings)) expect(timing.p95,resource+' p95').toBeLessThanOrEqual(250)
  expect(searchMs,'search') .toBeLessThanOrEqual(100)
  expect(filterMs,'filter').toBeLessThanOrEqual(100)
  expect(navigationMs,'navigation').toBeLessThanOrEqual(1000)
  expect(report.maxLongTaskMs,'drag main-thread long task').toBeLessThanOrEqual(100)
})

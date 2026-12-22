import { resolve } from 'node:path'
import { test, expect, testDatabase } from './fixtures'

test('local trust boundary, restricted files and inert saved text', async ({page,request}) => {
  const backend = 'http://127.0.0.1:8799'
  expect((await request.get(backend+'/api/meta',{headers:{Host:'unexpected.example:8799'}})).status()).toBe(403)
  expect((await request.get(backend+'/api/meta',{headers:{Host:'localhost:8799'}})).status()).toBe(200)
  expect((await request.post('/api/organizations',{data:{name:'Forbidden'},headers:{Origin:'https://unexpected.example'}})).status()).toBe(403)
  expect((await request.post('/api/organizations',{data:'name=bad',headers:{'Content-Type':'text/plain'}})).status()).toBe(400)
  const malformed=await request.post('/api/organizations',{data:Buffer.from('{'),headers:{'Content-Type':'application/json'}})
  expect(malformed.status()).toBe(400)
  expect((await malformed.json()).error.code).toBe('malformed_json')
  const badLink=await request.post('/api/organizations',{data:{name:'Unsafe URL',website:'javascript:alert(1)'}})
  expect(badLink.status()).toBe(422)
  expect((await badLink.json()).error.fields.website).toBeTruthy()
  expect(await badLink.text()).not.toContain('Traceback')
  const stored='<script>window.__accountableInjected=true</script>'
  const created=await request.post('/api/organizations',{data:{name:'Script-like text',notes:stored,website:'safe-company.example'},headers:{Origin:'http://127.0.0.1:5199'}})
  expect(created.status()).toBe(201)
  const organization=await created.json()
  await page.goto('/organizations/'+organization.id)
  await expect(page.getByText(stored,{exact:true})).toBeVisible()
  expect(await page.evaluate(()=>Reflect.get(window,'__accountableInjected'))).toBeUndefined()
  await expect(page.getByRole('link',{name:'https://safe-company.example/'})).toHaveAttribute('href','https://safe-company.example/')
  for (const path of [
    '/data/accountable.db','/data/accountable.db-wal','/.git/config','/docs/spec.md',
    '/@fs/'+testDatabase().replaceAll('\\','/'),
    '/@fs/'+resolve('backend/accountable/main.py').replaceAll('\\','/'),
  ]) {
    const response = await request.get(path)
    expect([403,404],path).toContain(response.status())
  }
  await page.goto('/')
  await expect(page.getByTestId('dashboard-value')).toBeVisible()
  expect(await page.evaluate(async()=>{ await document.fonts.ready; return document.fonts.check('14px "Instrument Sans Variable"') })).toBe(true)
  expect(await page.evaluate(async()=>{ await document.fonts.ready; return document.fonts.check('14px "JetBrains Mono Variable"') })).toBe(true)
})

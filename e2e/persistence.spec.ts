import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { test, expect } from './fixtures'
import { startServices } from './services'

test('owned service restart and confirmed disposable reset retain or replace data as requested', async ({ playwright }) => {
  test.setTimeout(120_000)
  const directory = mkdtempSync(join(tmpdir(), 'accountable-e2e-'))
  const database = join(directory, 'restart.db')
  let services: Awaited<ReturnType<typeof startServices>> | undefined
  const context = await playwright.request.newContext({ baseURL: 'http://127.0.0.1:5197' })
  try {
    services = await startServices(database, 5197, 8797)
    const created = await (await context.post('/api/organizations', { data: { name: 'Restart company' } })).json()
    expect(created.name).toBe('Restart company')
    const contact = await (await context.post('/api/contacts', { data: { name: 'Restart contact', organization_id: created.id } })).json()
    const deal = await (await context.post('/api/deals', { data: { name: 'Restart deal', organization_id: created.id, main_contact_id: contact.id, value_cents: '12501', expected_close_date: '2027-01-15' } })).json()
    const activity = await (await context.post('/api/activities', { data: { description: 'Restart call', type: 'call', deal_id: deal.id } })).json()
    const moved = await context.post(`/api/deals/${deal.id}/move`, { data: { source_stage: 'new', stage: 'qualified', destination_index: 0 } })
    expect(moved.ok()).toBe(true)
    const board = await (await context.get('/api/pipeline')).json()
    await context.delete(`/api/contacts/${contact.id}`)
    await services.stop()
    services = undefined
    services = await startServices(database, 5197, 8797)
    expect((await (await context.get(`/api/deals/${deal.id}`)).json()).timeline.map((row: {id: number}) => row.id)).toContain(activity.id)
    expect((await (await context.get(`/api/contacts/${contact.id}`)).json()).record.deleted_at).toBeTruthy()
    const restored = await (await context.get('/api/pipeline')).json()
    expect(restored.columns.map((column: {items: {id:number}[]}) => column.items.map(row => row.id))).toEqual(board.columns.map((column: {items: {id:number}[]}) => column.items.map(row => row.id)))
    const cancelled = spawnSync('uv', ['run', '--no-sync', 'python', '-m', 'accountable.cli', 'seed', '--database', database], { input: 'RESET\n', encoding: 'utf8' })
    expect(cancelled.status).not.toBe(0)
    expect((await context.get(`/api/deals/${deal.id}`)).ok()).toBe(true)
    const reset = spawnSync('uv', ['run', '--no-sync', 'python', '-m', 'accountable.cli', 'seed', '--database', database, '--confirm-test-reset'], { encoding: 'utf8' })
    expect(reset.status, reset.stderr).toBe(0)
    expect((await context.get(`/api/deals/${deal.id}`)).status()).toBe(404)
    expect((await (await context.get('/api/organizations')).json()).items).toHaveLength(20)
    expect(existsSync(database)).toBe(true)
  } finally {
    await services?.stop()
    await context.dispose()
    rmSync(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
  }
})

test('fixture and test-reset commands reject a separate sentinel database', async () => {
  const directory=mkdtempSync(join(tmpdir(),'accountable-sentinel-'))
  const database=join(directory,'sentinel.db')
  try {
    const create=spawnSync('uv',['run','--no-sync','python','-c',
      'import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.execute("CREATE TABLE sentinel (value TEXT)"); c.execute("INSERT INTO sentinel VALUES (?)", ("preserve",)); c.commit(); c.close()',database],{encoding:'utf8'})
    expect(create.status,create.stderr).toBe(0)
    const before=readFileSync(database)
    for (const command of [
      ['run','--no-sync','python','backend/tests/e2e_data.py',database,'sample'],
      ['run','--no-sync','python','-m','accountable.cli','seed','--database',database,'--confirm-test-reset'],
    ]) {
      const result=spawnSync('uv',command,{encoding:'utf8'})
      expect(result.status).not.toBe(0)
      expect(readFileSync(database)).toEqual(before)
    }
  } finally { rmSync(directory,{recursive:true,force:true}) }
})

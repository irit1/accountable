import { test as base, expect } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { validateTestDatabase } from './services'


export function testDatabase() { return validateTestDatabase(process.env.ACCOUNTABLE_E2E_DB) }

export function resetFixture(mode: 'sample' | 'empty' | 'performance' = 'sample') {
  const result = spawnSync('uv', ['run', '--no-sync', 'python', 'backend/tests/e2e_data.py', testDatabase(), mode], {
    cwd: process.cwd(), encoding: 'utf8', timeout: 45_000,
  })
  if (result.status !== 0) throw new Error(`Fixture setup failed: ${result.stderr}`)
}

export const test = base.extend<{ seedFixture: void; observeBrowser: { allow: (pattern: RegExp) => void } }>({
  seedFixture: [async ({}, use) => {
    resetFixture()
    await use()
  }, { auto: true }],
  observeBrowser: [async ({ page }, use) => {
    const errors: string[] = []
    const external: string[] = []
    const allowed: RegExp[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('request', request => {
      const url = new URL(request.url())
      if ((url.protocol === 'http:' || url.protocol === 'https:') && !['127.0.0.1', 'localhost'].includes(url.hostname)) external.push(request.url())
    })
    await use({ allow: pattern => allowed.push(pattern) })
    expect(external, 'Unexpected external requests').toEqual([])
    expect(errors.filter(error => !allowed.some(pattern => pattern.test(error))), 'Browser errors').toEqual([])
  }, { auto: true }],
})

export { expect }

import { defineConfig } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { validateTestDatabase } from './e2e/services'

const frontendPort = 5199


if (!process.env.ACCOUNTABLE_E2E_DB) {
  const directory = mkdtempSync(join(tmpdir(), 'accountable-e2e-'))
  process.env.ACCOUNTABLE_E2E_DB = join(directory, 'test.db')
  process.once('exit', () => {
    try { rmSync(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }) }
    catch { /* The owned OS temporary directory can be removed after the process exits. */ }
  })
}

validateTestDatabase(process.env.ACCOUNTABLE_E2E_DB)

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 8_000 },
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${frontendPort}`,
    channel: 'chrome',
    headless: true,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  globalSetup: './e2e/global-setup.ts',
})

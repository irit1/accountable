import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'

export async function choose(page: Page, label: string, value: string) {
  await page.getByRole('button', { name: new RegExp(`^${label}:`) }).click()
  const plural = label === 'Organization' ? 'organizations' : 'contacts'
  await page.getByRole('textbox', { name: `Search ${plural}` }).fill(value)
  await page.getByRole('option', { name: new RegExp(value) }).click()
}
export async function save(page: Page) {
  await page.getByRole('button', { name: 'Save changes', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

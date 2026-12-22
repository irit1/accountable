import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'

export async function dragTo(page: Page, name: string, stage: string, index: number) {
  const handle = page.getByRole('button',{name:`Drag ${name}`,exact:true})
  // The saved order can reach the API before the browser finishes reconciling
  // the move. Raw mouse events do not wait for a disabled handle to be enabled.
  await expect(handle).toBeEnabled()
  await handle.scrollIntoViewIfNeeded()
  const from = (await handle.boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2 + 8, from.y + from.height / 2 + 8, {steps:4})
  const slot = page.getByTestId(`slot-${stage}-${index}`)
  try {
    await expect(handle.locator('..')).toHaveClass(/dragging-source/)
    await slot.scrollIntoViewIfNeeded()
    const to = (await slot.boundingBox())!
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {steps:15})
    await expect(slot).toHaveClass(/selected-slot/)
  } finally { await page.mouse.up() }
}

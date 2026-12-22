import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { AppRoutes } from './App'
import { dashboard, json, meta, renderApp } from '../../tests/fixtures'

test('the shell retains navigation and provides a recoverable connection error', async () => {
  let failed = false
  const request = vi.fn(async (path: string) => {
    if (path === '/api/meta') return json(meta)
    if (!failed) { failed = true; throw new Error('Connection refused') }
    return json(dashboard)
  })
  vi.stubGlobal('fetch', request)
  const user = userEvent.setup()
  renderApp(<AppRoutes />)
  expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
  expect(await screen.findByRole('alert')).toHaveTextContent('Check that Accountable is running')
  await user.click(screen.getByRole('button', { name: 'Retry' }))
  expect(await screen.findByTestId('dashboard-value')).toHaveTextContent('$233,300.00')
  expect(screen.getByLabelText('Revenue won over the last 12 months').querySelector('svg.recharts-surface')).toHaveAttribute('width', '640')
  expect(screen.getByLabelText('Monthly deal wins').querySelector('svg.recharts-surface')).toHaveAttribute('height', '300')
})

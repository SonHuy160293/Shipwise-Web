import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AppLayout } from '@/app/layouts/app-layout'
describe('application shell', () => {
  it('collapses and expands without losing accessible navigation', async () => {
    const user = userEvent.setup()
    const client = new QueryClient()
    client.setQueryData(['auth', 'account'], {
      status: 'signed-in',
      account: {
        userId: '019cfc22-7a83-7000-8000-000000000001',
        email: 'ana@example.test',
        displayName: 'Ana',
      },
    })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <AppLayout />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(
      screen.getByRole('button', { name: 'Expand sidebar' }),
    ).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.getByRole('link', { name: 'Organizations' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Expand sidebar' }))
    expect(
      screen.getByRole('button', { name: 'Collapse sidebar' }),
    ).toHaveAttribute('aria-expanded', 'true')
  })
})

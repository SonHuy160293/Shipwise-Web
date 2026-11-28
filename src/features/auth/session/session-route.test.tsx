import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { SessionRoute } from './session-route'

afterEach(() => vi.unstubAllGlobals())

it('keeps workspace input and focus during a background account check', async () => {
  const account = () =>
    Response.json({
      success: true,
      data: {
        userId: '019cfc22-7a83-7000-8000-000000000001',
        email: 'ana@example.test',
        displayName: 'Ana',
      },
    })
  let finish!: (response: Response) => void
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(account())
    .mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve
        }),
    )
  vi.stubGlobal('fetch', fetch)
  const client = new QueryClient()
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SessionRoute access="workspace">
          <input aria-label="Workspace draft" />
        </SessionRoute>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  const draft = await screen.findByRole('textbox', { name: 'Workspace draft' })
  await user.type(draft, 'Before')
  let refetch: Promise<void>
  act(() => {
    refetch = client.invalidateQueries()
  })
  expect(fetch).toHaveBeenCalledTimes(2)
  await user.keyboard(' and during')
  expect(screen.queryByRole('status')).toBeNull()
  expect(draft).toHaveFocus()
  await act(async () => {
    finish(account())
    await refetch
  })
  expect(screen.getByRole('textbox')).toHaveValue('Before and during')
})

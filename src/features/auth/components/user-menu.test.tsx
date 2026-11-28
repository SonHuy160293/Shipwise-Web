import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { UserMenu } from './user-menu'

afterEach(() => vi.unstubAllGlobals())

function renderMenu(displayName: string) {
  const client = new QueryClient()
  client.setQueryData(['auth', 'account'], {
    status: 'signed-in',
    account: {
      userId: '019cfc22-7a83-7000-8000-000000000001',
      email: 'ana@example.test',
      displayName,
    },
  })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/projects']}>
        <Routes>
          <Route path="/projects" element={<UserMenu />} />
          <Route path="/profile" element={<h1>My Profile</h1>} />
          <Route path="/sign-in" element={<h1>Sign in</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return screen.getByRole('button', { name: 'Open user menu' })
}

it.each([
  ['Ana Martinez Lopez', 'AM'],
  ['Ana', 'AN'],
])(
  'shows the account identity for %s and links to its profile',
  async (name, initials) => {
    const user = userEvent.setup()
    const trigger = renderMenu(name)
    expect(trigger).toHaveTextContent(initials)
    expect(trigger).toHaveTextContent(name)
    await user.tab()
    await user.keyboard('{Enter}')
    const menu = within(await screen.findByRole('menu'))
    expect(menu.getByText(name)).toBeVisible()
    expect(menu.getByText('ana@example.test')).toBeVisible()
    expect(
      menu.getByRole('menuitem', { name: 'Sign out' }),
    ).not.toHaveAttribute('aria-disabled', 'true')
    await user.click(menu.getByRole('menuitem', { name: 'My Profile' }))
    expect(
      await screen.findByRole('heading', { name: 'My Profile' }),
    ).toBeVisible()
  },
)

it.each([200, 503])(
  'announces pending sign-out and returns to sign-in after HTTP %i',
  async (status) => {
    let finish!: (response: Response) => void
    const fetch = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve
        }),
    )
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    renderMenu('Ana')
    await user.tab()
    await user.keyboard('{Enter}')
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    const pending = await screen.findByRole('menuitem', {
      name: 'Signing out…',
    })
    expect(pending).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('Signing out…')
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith(
      '/api/v1/auth/sign-out',
      expect.objectContaining({ method: 'POST' }),
    )
    finish(Response.json({ success: status === 200, data: null }, { status }))
    expect(
      await screen.findByRole('heading', { name: 'Sign in' }),
    ).toBeVisible()
  },
)

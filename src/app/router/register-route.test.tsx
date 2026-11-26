import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { router } from './router'

afterEach(() => vi.unstubAllGlobals())

function openRoute(path: string) {
  const client = new QueryClient()
  const memoryRouter = createMemoryRouter(router.routes, {
    initialEntries: [path],
  })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={memoryRouter} />
    </QueryClientProvider>,
  )
  return memoryRouter
}

function accountResponse() {
  return Response.json({
    success: true,
    data: {
      userId: '019cfc22-7a83-7000-8000-000000000001',
      email: 'a@example.test',
      displayName: 'Ana',
    },
  })
}

it('loads /register in the public shell outside the workspace', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(null, { status: 401 })),
  )
  const memoryRouter = openRoute('/register')
  expect(
    await screen.findByRole('heading', { name: 'Create an account' }),
  ).toBeVisible()
  expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')
  expect(screen.getByRole('main')).toHaveAttribute('tabindex', '-1')
  expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute(
    'href',
    '#main-content',
  )
  expect(screen.getByRole('link', { name: 'Shipwise home' })).toBeVisible()
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: 'Open user menu' }),
  ).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Create account' })).toBeVisible()
  memoryRouter.dispose()
})

it('withholds the workspace during the check and returns a signed-out visitor to sign-in', async () => {
  let finishCheck!: (value: Response) => void
  const fetch = vi
    .fn()
    .mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        finishCheck = resolve
      }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
  vi.stubGlobal('fetch', fetch)
  const route = openRoute('/projects?sort=name#planned')
  expect(await screen.findByRole('status')).toBeVisible()
  expect(screen.queryByRole('complementary')).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Projects' })).toBeNull()
  finishCheck(new Response(null, { status: 401 }))
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible()
  expect(route.state.location.pathname).toBe('/sign-in')
  expect(new URLSearchParams(route.state.location.search).get('returnTo')).toBe(
    '/projects?sort=name#planned',
  )
  expect(fetch.mock.calls.map(([path]) => path)).toEqual([
    '/api/v1/account',
    '/api/v1/auth/refresh',
  ])
  route.dispose()
})

it.each(['/sign-in?returnTo=/projects', '/register'])(
  'redirects signed-in visitors from %s to organizations',
  async (path) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => accountResponse()),
    )
    const route = openRoute(path)
    expect(
      await screen.findByRole('heading', { name: 'Organizations' }),
    ).toBeVisible()
    expect(route.state.location.pathname).toBe('/organizations')
    route.dispose()
  },
)

it.each([403, 503, 'offline'])(
  'keeps the requested route after refresh failure %s and retries on demand',
  async (failure) => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
    if (typeof failure === 'number')
      fetch.mockResolvedValueOnce(new Response(null, { status: failure }))
    else fetch.mockRejectedValueOnce(new TypeError('offline'))
    fetch.mockResolvedValueOnce(accountResponse())
    vi.stubGlobal('fetch', fetch)
    const route = openRoute('/projects')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    expect(route.state.location.pathname).toBe('/projects')
    expect(screen.queryByRole('complementary')).toBeNull()
    fireEvent.click(retry)
    expect(
      await screen.findByRole('heading', { name: 'Projects' }),
    ).toBeVisible()
    expect(fetch.mock.calls.map(([path]) => path)).toEqual([
      '/api/v1/account',
      '/api/v1/auth/refresh',
      '/api/v1/account',
    ])
    route.dispose()
  },
)

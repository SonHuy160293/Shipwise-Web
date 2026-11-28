import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { SignInForm } from './sign-in-form'

afterEach(() => vi.unstubAllGlobals())

function openForm(search = '') {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/sign-in' + search]}>
        <Routes>
          <Route path="/sign-in" element={<SignInForm />} />
          <Route path="/organizations" element={<h1>Organizations</h1>} />
          <Route path="/projects" element={<h1>Projects</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return {
    email: screen.getByLabelText('Email'),
    password: screen.getByLabelText('Password'),
    submit: screen.getByRole('button', { name: 'Sign in' }),
  }
}

function fill(fields: ReturnType<typeof openForm>) {
  fireEvent.change(fields.email, { target: { value: 'ana@example.test' } })
  fireEvent.change(fields.password, { target: { value: ' pass phrase ' } })
}

function serverError(status: number, code: string) {
  return Response.json(
    {
      success: false,
      data: null,
      error: {
        code,
        message: 'Private server message',
        errors: { password: ['Private detail'] },
      },
    },
    { status },
  )
}

it('links invalid fields to their errors and focuses the first', async () => {
  const fields = openForm()
  await userEvent.click(fields.submit)
  expect(fields.email).toHaveFocus()
  for (const [field, message] of [
    [fields.email, 'Enter an email of 1–254 characters.'],
    [fields.password, 'Enter a password of 1–128 characters.'],
  ] as const) {
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription(message)
  }
})

it('focuses the server-named field and presents local copy', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(serverError(400, 'Validation.Failure')),
  )
  const fields = openForm()
  fill(fields)
  await userEvent.click(fields.submit)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Enter a password of 1–128 characters.',
  )
  expect(fields.password).toHaveFocus()
  expect(fields.email).toHaveAttribute('aria-invalid', 'false')
  expect(screen.queryByText(/Private/)).toBeNull()
})

it.each([
  [401, 'Auth.InvalidCredentials', 'Email or password is incorrect.'],
  [
    429,
    'Request.TooManyRequests',
    'Too many sign-in attempts. Please wait a moment and try again.',
  ],
  [403, 'Request.Forbidden', 'Unable to sign in right now. Please try again.'],
  [413, '', 'Unable to sign in right now. Please try again.'],
  [503, '', 'Unable to sign in right now. Please try again.'],
  [0, '', 'Unable to sign in right now. Please try again.'],
] as const)(
  'focuses a retryable form alert after status %i (0 for offline)',
  async (status, code, message) => {
    const fetch = vi.fn()
    if (status) fetch.mockResolvedValue(serverError(status, code))
    else fetch.mockRejectedValue(new TypeError('offline'))
    vi.stubGlobal('fetch', fetch)
    const fields = openForm()
    fill(fields)
    await userEvent.click(fields.submit)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(message)
    expect(alert).toHaveFocus()
    expect(fields.submit).toBeEnabled()
    expect(fields.email).toHaveValue('ana@example.test')
    if (status === 401) expect(fields.password).toHaveValue('')
  },
)

it.each([
  ['?returnTo=/projects', 'Projects'],
  ['?returnTo=//other.example', 'Organizations'],
] as const)(
  'announces a single pending request and navigates on success for %s',
  async (search, destination) => {
    let finish!: (response: Response) => void
    const fetch = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve
        }),
    )
    vi.stubGlobal('fetch', fetch)
    const fields = openForm(search)
    fill(fields)
    await userEvent.click(fields.submit)
    expect(screen.getByRole('status')).toHaveTextContent('Signing in…')
    expect(fields.submit).toBeDisabled()
    expect(fields.email).toHaveAttribute('readonly')
    expect(fields.password).toHaveAttribute('readonly')
    fireEvent.submit(fields.submit.closest('form')!)
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
    finish(
      Response.json({
        success: true,
        data: {
          userId: '019cfc22-7a83-7000-8000-000000000001',
          email: 'ana@example.test',
          displayName: 'Ana',
        },
      }),
    )
    expect(
      await screen.findByRole('heading', { name: destination }),
    ).toBeVisible()
    expect(fetch).toHaveBeenCalledTimes(1)
  },
)

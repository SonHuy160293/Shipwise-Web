import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { mapSignInError, signIn, useSignInMutation } from './sign-in'
import { useSignOutMutation } from './sign-out'
import { protectedRequest, useAccountQuery } from '../session/account'
import { signInFieldMessages } from '../schemas/session'
import type { paths } from '@/lib/api/generated/schema'

const input = { email: '  Ana  ', password: ' a ' }
const envelope = {
  success: true,
  data: {
    userId: '019cfc22-7a83-7000-8000-000000000001',
    email: 'ana@example.test',
    displayName: 'Ana',
  },
} satisfies paths['/api/v1/auth/sign-in']['post']['responses'][200]['content']['application/json']

afterEach(() => vi.unstubAllGlobals())

function setup(client: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
}

it('accepts a trimmed identifier and preserves the password exactly', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json(envelope))
  vi.stubGlobal('fetch', fetch)
  await expect(signIn(input)).resolves.toEqual(envelope.data)
  expect(fetch).toHaveBeenCalledWith(
    '/api/v1/auth/sign-in',
    expect.objectContaining({
      method: 'POST',
      credentials: 'same-origin',
      body: JSON.stringify({ email: 'Ana', password: ' a ' }),
    }),
  )
})

it.each([
  { email: ' ', password: '' },
  { email: 'a'.repeat(255), password: 'p'.repeat(129) },
])('rejects invalid fields before sending', async (invalid) => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  await expect(signIn(invalid)).rejects.toMatchObject({
    details: { kind: 'validation', fieldErrors: signInFieldMessages },
  })
  expect(fetch).not.toHaveBeenCalled()
})

it.each([
  [
    400,
    'Validation.Failure',
    { kind: 'validation', fieldErrors: { email: signInFieldMessages.email } },
  ],
  [
    401,
    'Auth.InvalidCredentials',
    { kind: 'invalid-credentials', message: 'Email or password is incorrect.' },
  ],
  [
    429,
    'Request.TooManyRequests',
    {
      kind: 'rate-limited',
      retryAfterSeconds: 14,
      message:
        'Too many sign-in attempts. Please wait 14 seconds and try again.',
    },
  ],
  [401, 'Auth.SessionExpired', { kind: 'failure' }],
  [403, 'Request.OriginRejected', { kind: 'failure' }],
  [413, 'Payload.TooLarge', { kind: 'failure' }],
  [500, 'Server.Failure', { kind: 'failure' }],
] as const)(
  'maps %s %s to frontend copy without refreshing or retrying',
  async (status, code, expected) => {
    const body = {
      success: false,
      error: {
        code,
        message: 'private text',
        errors: { email: ['private text'], other: ['private text'] },
      },
    }
    const fetch = vi
      .fn()
      .mockResolvedValue(
        Response.json(body, { status, headers: { 'Retry-After': '14' } }),
      )
    vi.stubGlobal('fetch', fetch)
    const failure = await signIn(input).catch(mapSignInError)
    expect(failure).toMatchObject(expected)
    expect(JSON.stringify(failure)).not.toContain('private')
    expect(fetch).toHaveBeenCalledTimes(1)
  },
)

it('rejects a malformed success response', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        Response.json({ success: true, data: { email: 'private' } }),
      ),
  )
  await expect(signIn(input)).rejects.toMatchObject({
    details: { kind: 'failure' },
  })
})

it.each([200, 503])(
  'seeds the signed-in account and clears cached data even when sign-out returns %s',
  async (status) => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(Response.json(envelope))
      .mockResolvedValueOnce(new Response(null, { status }))
    vi.stubGlobal('fetch', fetch)
    const client = new QueryClient()
    const signedOut = vi.fn()
    const { result } = renderHook(
      () => ({
        session: useAccountQuery(),
        signIn: useSignInMutation(),
        signOut: useSignOutMutation(signedOut),
      }),
      { wrapper: setup(client) },
    )
    await waitFor(() =>
      expect(result.current.session.data?.status).toBe('signed-out'),
    )
    await act(async () => {
      await result.current.signIn.mutateAsync(input)
    })
    await waitFor(() =>
      expect(result.current.session.data).toEqual({
        status: 'signed-in',
        account: envelope.data,
      }),
    )
    client.setQueryData(['private'], 'private')
    await act(async () => {
      result.current.signOut.mutate()
    })
    await waitFor(() =>
      expect(result.current.session.data?.status).toBe('signed-out'),
    )
    expect(client.getQueryData(['private'])).toBeUndefined()
    expect(signedOut).toHaveBeenCalledOnce()
    expect(fetch.mock.calls.map(([path]) => path)).toEqual([
      '/api/v1/account',
      '/api/v1/auth/refresh',
      '/api/v1/auth/sign-in',
      '/api/v1/auth/sign-out',
    ])
  },
)

it.each([
  [401, 'signed-out'],
  [503, 'check-failed'],
] as const)(
  'updates an already mounted account observer after a different request fails to refresh (%s)',
  async (status, expected) => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json(envelope))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status }))
    vi.stubGlobal('fetch', fetch)
    const client = new QueryClient()
    const { result } = renderHook(() => useAccountQuery(), {
      wrapper: setup(client),
    })
    await waitFor(() => expect(result.current.data?.status).toBe('signed-in'))
    await act(async () => {
      await expect(
        protectedRequest(client, 'GET', '/v1/account'),
      ).rejects.toMatchObject({ status })
    })
    await waitFor(() => expect(result.current.data?.status).toBe(expected))
  },
)

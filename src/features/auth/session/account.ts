/* eslint-disable no-restricted-imports -- Same-feature imports. */
import { useQuery, type QueryClient } from '@tanstack/react-query'
import { ApiResponseError } from '@/lib/api/api-response-error'
import {
  createProtectedRequest,
  http,
  type HttpMethod,
  type RequestOptions,
} from '@/lib/api/http-client'
import type { paths } from '@/lib/api/generated/schema'
import { readAccount, type Account } from '@/features/auth/schemas/session'

const accountPath = '/api/v1/account' satisfies keyof paths
const refreshPath = '/api/v1/auth/refresh' satisfies keyof paths
const accountKey = ['auth', 'account'] as const
type Session =
  | { status: 'signed-in'; account: Account }
  | { status: 'signed-out' }
  | { status: 'check-failed' }

function failedCheck(error: unknown): Session {
  return {
    status:
      error instanceof ApiResponseError && error.status === 401
        ? 'signed-out'
        : 'check-failed',
  }
}

// The browser has one QueryClient per tab. Ending a session also ends any
// old requests, so a delayed response cannot repopulate the next user's cache.
function createTransport(client: QueryClient) {
  const lifetime = new AbortController()
  const request = createProtectedRequest(async () => {
    try {
      readAccount(
        await http.post(refreshPath.slice('/api'.length), {
          signal: lifetime.signal,
        }),
      )
    } catch (error) {
      lifetime.signal.throwIfAborted()
      client.setQueryData(accountKey, failedCheck(error))
      throw error
    }
  })
  return { lifetime, request }
}
const transports = new WeakMap<
  QueryClient,
  ReturnType<typeof createTransport>
>()

export async function protectedRequest<T = unknown>(
  client: QueryClient,
  method: HttpMethod,
  path: string,
  options: RequestOptions = {},
) {
  let transport = transports.get(client)
  if (!transport) {
    transport = createTransport(client)
    transports.set(client, transport)
  }
  const lifetime = transport.lifetime.signal
  const signal = options.signal
    ? AbortSignal.any([options.signal, lifetime])
    : lifetime
  try {
    return await transport.request<T>(method, path, { ...options, signal })
  } catch (error) {
    signal.throwIfAborted()
    // A second 401 after a successful refresh also ends local authorization.
    if (error instanceof ApiResponseError && error.status === 401)
      client.setQueryData(accountKey, {
        status: 'signed-out',
      } satisfies Session)
    throw error
  }
}

export function replaceSession(client: QueryClient, session: Session) {
  transports.get(client)?.lifetime.abort()
  transports.delete(client)
  // Keep mounted account observers attached while replacing the identity.
  const accountQuery = client
    .getQueryCache()
    .find({ queryKey: accountKey, exact: true })
  void client.cancelQueries({ queryKey: accountKey, exact: true })
  client.removeQueries({ predicate: (query) => query !== accountQuery })
  client.getMutationCache().clear()
  client.setQueryData(accountKey, session)
}

export function useAccountQuery() {
  return useQuery({
    queryKey: accountKey,
    queryFn: async ({ client, signal }): Promise<Session> => {
      try {
        const body = await protectedRequest(
          client,
          'GET',
          accountPath.slice('/api'.length),
          { signal },
        )
        return { status: 'signed-in', account: readAccount(body) }
      } catch (error) {
        signal.throwIfAborted()
        return failedCheck(error)
      }
    },
    retry: false,
    staleTime: 30_000,
    networkMode: 'always',
  })
}

/* eslint-disable no-restricted-imports -- Same-feature imports. */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiResponseError } from '@/lib/api/api-response-error'
import { http } from '@/lib/api/http-client'
import type { paths } from '@/lib/api/generated/schema'
import {
  readAccount,
  signInFieldMessages,
  signInSchema,
  type SignInInput,
} from '@/features/auth/schemas/session'
import { replaceSession } from '@/features/auth/session/account'

const path = '/api/v1/auth/sign-in' satisfies keyof paths
type FieldErrors = Partial<Record<keyof SignInInput, string>>
export type SignInFailure =
  | { kind: 'validation'; fieldErrors: FieldErrors; message: string }
  | { kind: 'invalid-credentials' | 'failure'; message: string }
  | {
      kind: 'rate-limited'
      retryAfterSeconds: number | undefined
      message: string
    }

export class SignInError extends Error {
  readonly details: SignInFailure
  constructor(details: SignInFailure) {
    super(details.message)
    this.name = 'SignInError'
    this.details = details
  }
}

function validationError(fields: PropertyKey[]): SignInFailure {
  const fieldErrors: FieldErrors = {}
  for (const field of ['email', 'password'] as const) {
    if (fields.includes(field)) fieldErrors[field] = signInFieldMessages[field]
  }
  return {
    kind: 'validation',
    fieldErrors,
    message: 'Check your details and try again.',
  }
}

export function mapSignInError(error: unknown): SignInFailure {
  if (error instanceof SignInError) return error.details
  if (error instanceof ApiResponseError) {
    if (error.status === 400 && error.code === 'Validation.Failure')
      return validationError(Object.keys(error.errors ?? {}))
    if (error.status === 401 && error.code === 'Auth.InvalidCredentials')
      return {
        kind: 'invalid-credentials',
        message: 'Email or password is incorrect.',
      }
    if (error.status === 429 && error.code === 'Request.TooManyRequests') {
      const seconds = error.retryAfterSeconds
      const wait = seconds === undefined ? 'a moment' : `${seconds} seconds`
      return {
        kind: 'rate-limited',
        retryAfterSeconds: seconds,
        message: `Too many sign-in attempts. Please wait ${wait} and try again.`,
      }
    }
  }
  return {
    kind: 'failure',
    message: 'Unable to sign in right now. Please try again.',
  }
}

export async function signIn(
  input: SignInInput,
  options: { signal?: AbortSignal } = {},
) {
  const parsed = signInSchema.safeParse(input)
  if (!parsed.success)
    throw new SignInError(
      validationError(
        parsed.error.issues.flatMap((issue) => issue.path.slice(0, 1)),
      ),
    )
  try {
    return readAccount(
      await http.post(path.slice('/api'.length), {
        ...options,
        body: parsed.data,
      }),
    )
  } catch (error) {
    if (
      options.signal?.aborted ||
      (error instanceof DOMException && error.name === 'AbortError')
    )
      throw error
    throw new SignInError(mapSignInError(error))
  }
}

export function useSignInMutation(onSignedIn?: () => void) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: SignInInput) => signIn(input),
    onSuccess: (account) => {
      replaceSession(client, { status: 'signed-in', account })
      onSignedIn?.()
    },
    retry: false,
    networkMode: 'always',
    gcTime: 0,
  })
}

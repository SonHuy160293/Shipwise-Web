import { z } from 'zod'
import type { paths } from '@/lib/api/generated/schema'

type SignIn = paths['/api/v1/auth/sign-in']['post']
export type SignInInput = NonNullable<
  SignIn['requestBody']
>['content']['application/json']
type AccountEnvelope =
  paths['/api/v1/account']['get']['responses'][200]['content']['application/json']
export type Account = AccountEnvelope['data']

export const signInFieldMessages = {
  email: 'Enter an email of 1–254 characters.',
  password: 'Enter a password of 1–128 characters.',
} satisfies Record<keyof SignInInput, string>

export const signInSchema = z.object({
  email: z
    .string()
    .transform((value) =>
      value.replace(/^\p{White_Space}+|\p{White_Space}+$/gu, ''),
    )
    .pipe(
      z
        .string()
        .min(1, signInFieldMessages.email)
        .max(254, signInFieldMessages.email),
    ),
  password: z
    .string()
    .min(1, signInFieldMessages.password)
    .max(128, signInFieldMessages.password),
}) satisfies z.ZodType<SignInInput>

const accountEnvelope = z.object({
  success: z.literal(true),
  data: z.object({
    userId: z.uuid(),
    email: z.string(),
    displayName: z.string(),
  }),
  error: z.null().optional(),
}) satisfies z.ZodType<AccountEnvelope>

export function readAccount(body: unknown): Account {
  const parsed = accountEnvelope.safeParse(body)
  if (!parsed.success) throw new Error('Unable to read the account response.')
  return parsed.data.data
}

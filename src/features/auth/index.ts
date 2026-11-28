/* eslint-disable no-restricted-imports -- The public entry re-exports this feature's own modules. */
export { registerUser, useRegisterMutation } from '@/features/auth/api/register'
export {
  mapRegistrationError,
  RegistrationError,
} from '@/features/auth/api/registration-error'
export type { RegistrationFailure } from '@/features/auth/api/registration-error'
export {
  registrationSchema,
  registrationFieldMessages,
} from '@/features/auth/schemas/registration'
export type {
  RegistrationInput,
  RegistrationResponse,
  RegistrationField,
  RegistrationFieldErrors,
} from '@/features/auth/schemas/registration'
export { default as RegisterPage } from '@/features/auth/pages/register-page'
export { default as SignInPage } from '@/features/auth/pages/sign-in-page'
export { SessionRoute } from '@/features/auth/session/session-route'
export { signInDestination } from '@/features/auth/session/return-to'
export {
  protectedRequest,
  useAccountQuery,
} from '@/features/auth/session/account'
export {
  mapSignInError,
  SignInError,
  useSignInMutation,
} from '@/features/auth/api/sign-in'
export type { SignInFailure } from '@/features/auth/api/sign-in'
export { useSignOutMutation } from '@/features/auth/api/sign-out'
export {
  signInFieldMessages,
  signInSchema,
} from '@/features/auth/schemas/session'
export type { Account, SignInInput } from '@/features/auth/schemas/session'
export { UserMenu } from '@/features/auth/components/user-menu'

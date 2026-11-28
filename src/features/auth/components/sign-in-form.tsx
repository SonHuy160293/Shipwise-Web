/* eslint-disable no-restricted-imports -- Same-feature imports. */
import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { mapSignInError, useSignInMutation } from '@/features/auth/api/sign-in'
import { signInSchema, type SignInInput } from '@/features/auth/schemas/session'
import { signInDestination } from '@/features/auth/session/return-to'
import { PasswordControl } from '@/features/auth/components/password-control'

function focusAlert(element: HTMLDivElement | null) {
  element?.focus()
}

export function SignInForm() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [alert, setAlert] = useState('')
  const inFlight = useRef(false)
  const form = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  })
  const mutation = useSignInMutation(() => {
    form.resetField('password')
    void navigate(signInDestination(params.get('returnTo')), {
      replace: true,
      flushSync: true,
    })
  })

  async function submit(values: SignInInput) {
    if (inFlight.current) return
    inFlight.current = true
    setAlert('')
    try {
      await mutation.mutateAsync(values)
    } catch (error) {
      const failure = mapSignInError(error)
      if (failure.kind === 'validation') {
        let firstInvalid: keyof SignInInput | undefined
        for (const name of ['email', 'password'] as const) {
          const message = failure.fieldErrors[name]
          if (message) {
            firstInvalid ??= name
            form.setError(name, { type: 'server', message })
          }
        }
        if (firstInvalid) {
          form.setFocus(firstInvalid)
          return
        }
      }
      if (failure.kind === 'invalid-credentials') form.resetField('password')
      setAlert(failure.message)
    } finally {
      inFlight.current = false
      mutation.reset()
    }
  }

  return (
    <section
      aria-labelledby="sign-in-heading"
      className="mx-auto w-full max-w-md rounded-lg border bg-card p-6 md:p-8"
    >
      <h1
        id="sign-in-heading"
        className="mb-6 text-3xl font-semibold tracking-tight"
      >
        Sign in
      </h1>
      <Form {...form}>
        <form
          noValidate
          onSubmit={(event) =>
            void form.handleSubmit(submit, () => setAlert(''))(event)
          }
          className="space-y-5"
        >
          <FormField
            control={form.control}
            name="email"
            render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    autoComplete="username"
                    aria-describedby={
                      fieldState.invalid ? 'sign-in-email-error' : undefined
                    }
                    readOnly={mutation.isPending}
                    className="h-11"
                    {...field}
                  />
                </FormControl>
                <FormMessage role="alert" id="sign-in-email-error" />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <PasswordControl
                  autoComplete="current-password"
                  aria-describedby={
                    fieldState.invalid ? 'sign-in-password-error' : undefined
                  }
                  readOnly={mutation.isPending}
                  {...field}
                />
                <FormMessage role="alert" id="sign-in-password-error" />
              </FormItem>
            )}
          />
          {alert && (
            <div
              ref={focusAlert}
              tabIndex={-1}
              role="alert"
              className="rounded-md border border-destructive/40 px-3.5 py-2.5 text-sm text-destructive"
            >
              {alert}
            </div>
          )}
          <Button
            type="submit"
            disabled={mutation.isPending}
            className="w-full"
          >
            {mutation.isPending ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
        <span role="status" className="sr-only">
          {mutation.isPending ? 'Signing in…' : ''}
        </span>
      </Form>
      <div className="mt-4 text-center">
        <Button asChild variant="link" className="underline">
          <Link to="/register">Create an account</Link>
        </Button>
      </div>
    </section>
  )
}

import { PageContainer } from '@/components/layout/page'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingIndicator } from '@/components/shared/loading-indicator'
// eslint-disable-next-line no-restricted-imports -- Same-feature import.
import { SignInForm } from '@/features/auth/components/sign-in-form'

type CheckProps =
  { state: 'checking' } | { state: 'check-failed'; onRetry: () => void }

export function SessionCheckState(props: CheckProps) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-5">
      {props.state === 'checking' ? (
        <LoadingIndicator />
      ) : (
        <ErrorState onRetry={props.onRetry} />
      )}
    </main>
  )
}

export default function SignInPage() {
  return (
    <PageContainer>
      <SignInForm />
    </PageContainer>
  )
}

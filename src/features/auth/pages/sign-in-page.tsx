import { ErrorState } from '@/components/shared/error-state'
import { LoadingIndicator } from '@/components/shared/loading-indicator'

type CheckProps =
  { state: 'checking' } | { state: 'check-failed'; onRetry: () => void }

export function SessionCheckState(props: CheckProps) {
  return (
    <main className="grid min-h-dvh place-items-center">
      {props.state === 'checking' ? (
        <LoadingIndicator />
      ) : (
        <ErrorState onRetry={props.onRetry} />
      )}
    </main>
  )
}

export default function SignInPage() {
  return <h1>Sign in</h1>
}

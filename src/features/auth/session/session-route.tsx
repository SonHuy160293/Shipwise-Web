/* eslint-disable no-restricted-imports -- Same-feature imports. */
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useAccountQuery } from '@/features/auth/session/account'
import { SessionCheckState } from '@/features/auth/pages/sign-in-page'

export function SessionRoute({
  access,
  children,
}: {
  access: 'workspace' | 'public'
  children: ReactNode
}) {
  const session = useAccountQuery()
  const location = useLocation()
  if (!session.data || session.isFetching)
    return <SessionCheckState state="checking" />
  if (session.data.status === 'check-failed')
    return (
      <SessionCheckState
        state="check-failed"
        onRetry={() => void session.refetch()}
      />
    )
  if (access === 'public' && session.data.status === 'signed-in')
    return <Navigate replace to="/organizations" />
  if (access === 'workspace' && session.data.status === 'signed-out') {
    const returnTo = location.pathname + location.search + location.hash
    return (
      <Navigate
        replace
        to={{
          pathname: '/sign-in',
          search: new URLSearchParams({ returnTo }).toString(),
        }}
      />
    )
  }
  return children
}

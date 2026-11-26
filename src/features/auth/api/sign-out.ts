/* eslint-disable no-restricted-imports -- Same-feature imports. */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { paths } from '@/lib/api/generated/schema'
import { http } from '@/lib/api/http-client'
import { replaceSession } from '@/features/auth/session/account'

const path = '/api/v1/auth/sign-out' satisfies keyof paths

export function useSignOutMutation(onSignedOut?: () => void) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      await http.post(path.slice('/api'.length))
    },
    retry: false,
    gcTime: 0,
    networkMode: 'always',
    onSettled: () => {
      replaceSession(client, { status: 'signed-out' })
      onSignedOut?.()
    },
  })
}

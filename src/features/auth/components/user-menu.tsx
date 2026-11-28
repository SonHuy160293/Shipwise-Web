/* eslint-disable no-restricted-imports -- Same-feature imports. */
import { Link, useNavigate } from 'react-router'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useSignOutMutation } from '@/features/auth/api/sign-out'
import { useAccountQuery } from '@/features/auth/session/account'

function initials(displayName: string) {
  const [first = '', second] = displayName.trim().split(/\s+/u)
  const letters = second
    ? [Array.from(first)[0], Array.from(second)[0]]
    : Array.from(first).slice(0, 2)
  return letters.join('').toUpperCase()
}

export function UserMenu() {
  const session = useAccountQuery()
  const navigate = useNavigate()
  const signOut = useSignOutMutation(
    () => void navigate('/sign-in', { replace: true, flushSync: true }),
  )
  if (session.data?.status !== 'signed-in') return null
  const { displayName, email } = session.data.account
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="gap-2" aria-label="Open user menu">
          <span className="flex size-8 items-center justify-center rounded-full border text-xs">
            {initials(displayName)}
          </span>
          <span className="hidden max-w-40 truncate text-sm sm:inline">
            {displayName}
          </span>
          <ChevronDown size={14} aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 bg-background">
        <DropdownMenuLabel>
          <span className="block truncate">{displayName}</span>
          <span className="block truncate text-xs font-normal text-muted-foreground">
            {email}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link to="/profile">My Profile</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={signOut.isPending}
          onSelect={(event) => {
            event.preventDefault()
            signOut.mutate()
          }}
        >
          {signOut.isPending ? 'Signing out…' : 'Sign out'}
        </DropdownMenuItem>
        <span role="status" className="sr-only">
          {signOut.isPending ? 'Signing out…' : ''}
        </span>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function signInDestination(returnTo: string | null) {
  if (
    !returnTo?.startsWith('/') ||
    returnTo.startsWith('//') ||
    returnTo.includes('\\') ||
    /\p{Cc}/u.test(returnTo) ||
    new URL(returnTo, window.location.origin).pathname.startsWith('//')
  )
    return '/organizations'
  return returnTo
}

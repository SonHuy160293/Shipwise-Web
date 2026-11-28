import type { Page } from '@playwright/test'
import type { components } from '../../src/lib/api/generated/schema'

export const account = {
  success: true,
  data: {
    userId: '019cfc22-7a83-7000-8000-000000000001',
    email: 'ana.martinez@example.test',
    displayName: 'Ana Martinez',
  },
  error: null,
} satisfies components['schemas']['ApiSuccessResponseOfAccountResponse']

export function failure(
  code: string,
): components['schemas']['ApiFailureResponse'] {
  return {
    success: false,
    data: null,
    error: { code, message: 'Request failed.' },
  }
}

export async function signedOut(page: Page) {
  await page.route('**/api/v1/account', (route) =>
    route.fulfill({ status: 401, json: failure('Request.Unauthorized') }),
  )
  await page.route('**/api/v1/auth/refresh', (route) =>
    route.fulfill({ status: 401, json: failure('Auth.SessionExpired') }),
  )
}

export async function signedIn(page: Page) {
  await page.route('**/api/v1/account', (route) =>
    route.fulfill({ json: account }),
  )
}

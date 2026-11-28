import { expect, test, type Page } from '@playwright/test'
import { account, failure, signedIn, signedOut } from './session-fixtures'

async function capture(page: Page, state: string) {
  const width = page.viewportSize()?.width
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: `test-results/${state}-${width}.png`,
    fullPage: true,
  })
}

for (const width of [375, 768, 1440]) {
  test(`keyboard sign-in returns to the requested workspace and signs out at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await signedOut(page)
    await page.route('**/api/v1/auth/sign-in', (route) => {
      expect(route.request().method()).toBe('POST')
      expect(route.request().postDataJSON()).toEqual({
        email: account.data.email,
        password: 'test password',
      })
      return route.fulfill({ json: account })
    })
    let finishSignOut!: () => void
    const signOutPending = new Promise<void>((resolve) => {
      finishSignOut = resolve
    })
    await page.route('**/api/v1/auth/sign-out', async (route) => {
      expect(route.request().method()).toBe('POST')
      await signOutPending
      await route.fulfill({ json: { success: true, data: null, error: null } })
    })

    await page.goto('/projects?view=mine#work')
    await expect(page).toHaveURL(
      '/sign-in?returnTo=%2Fprojects%3Fview%3Dmine%23work',
    )
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
    await capture(page, 'sign-in')
    const email = page.getByLabel('Email')
    const password = page.getByLabel('Password', { exact: true })
    const toggle = page.getByRole('button', { name: 'Show password' })
    const submit = page.getByRole('button', { name: 'Sign in' })
    const wordmark = page.getByRole('link', { name: 'Shipwise home' })
    await expect(wordmark).toHaveAttribute('href', '/sign-in')
    for (const stop of [
      page.getByRole('link', { name: 'Skip to content' }),
      wordmark,
      email,
      password,
      toggle,
      submit,
      page.getByRole('link', { name: 'Create an account' }),
    ]) {
      await page.keyboard.press('Tab')
      await expect(stop).toBeFocused()
    }
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    await expect(email).toBeFocused()
    await capture(page, 'sign-in-validation')
    await page.keyboard.type(account.data.email)
    await page.keyboard.press('Tab')
    await page.keyboard.type('test password')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Space')
    await expect(password).toHaveAttribute('type', 'text')
    await expect(
      page.getByRole('button', { name: 'Hide password' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL('/projects?view=mine#work')
    await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible()

    const trigger = page.getByRole('button', { name: 'Open user menu' })
    await expect(trigger.getByText('AM', { exact: true })).toBeVisible()
    await expect(trigger.getByText(account.data.displayName)).toBeVisible({
      visible: width >= 640,
    })
    for (let i = 0; i < (width < 768 ? 4 : 3); i++)
      await page.keyboard.press('Tab')
    await expect(trigger).toBeFocused()
    await page.keyboard.press('Enter')
    const menu = page.getByRole('menu')
    await expect(menu.getByText(account.data.displayName)).toBeVisible()
    await expect(menu.getByText(account.data.email)).toBeVisible()
    await expect(
      menu.getByRole('menuitem', { name: 'My Profile' }),
    ).toBeFocused()
    await capture(page, 'user-menu')
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
    await page.keyboard.press('Space')
    await page.keyboard.press('End')
    await expect(menu.getByRole('menuitem', { name: 'Sign out' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(
      menu.getByRole('menuitem', { name: 'Signing out…' }),
    ).toBeDisabled()
    await expect(menu.getByRole('status')).toHaveText('Signing out…')
    finishSignOut()
    await expect(page).toHaveURL('/sign-in')
    await expect(email).toHaveValue('')
    await expect(trigger).toHaveCount(0)
  })
}

test('invalid credentials and throttling return focus to a safe alert', async ({
  page,
}) => {
  await signedOut(page)
  await page.route('**/api/v1/auth/sign-in', (route) =>
    route.fulfill({
      status: 401,
      json: failure('Auth.InvalidCredentials'),
    }),
  )
  await page.goto('/sign-in')
  const password = page.getByLabel('Password', { exact: true })
  const email = page.getByLabel('Email')
  const submit = page.getByRole('button', { name: 'Sign in' })
  await email.fill(account.data.email)
  await password.fill('incorrect')
  await submit.click()
  const alert = page.getByRole('alert')
  await expect(alert).toHaveText('Email or password is incorrect.')
  await expect(alert).toBeFocused()
  await expect(password).toHaveValue('')
  await expect(email).toHaveValue(account.data.email)
  await page.route('**/api/v1/auth/sign-in', (route) =>
    route.fulfill({
      status: 429,
      headers: { 'Retry-After': '42' },
      json: failure('Request.TooManyRequests'),
    }),
  )
  await password.fill('try again')
  await submit.click()
  await expect(alert).toHaveText(
    'Too many sign-in attempts. Please wait 42 seconds and try again.',
  )
  await expect(alert).toBeFocused()
  await expect(submit).toBeEnabled()
})

test('session checking and retry occupy the full page before the workspace mounts', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 900 })
  let finishCheck!: () => void
  const checking = new Promise<void>((resolve) => {
    finishCheck = resolve
  })
  await page.route('**/api/v1/account', async (route) => {
    await checking
    await route.fulfill({ status: 503 })
  })
  await page.goto('/projects')
  await expect(page.getByRole('status')).toHaveText('Loading page…')
  await expect(page.getByRole('banner')).toHaveCount(0)
  await capture(page, 'session-checking')
  finishCheck()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('banner')).toHaveCount(0)
  await capture(page, 'session-check-failed')
  await signedIn(page)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible()
})

test('keeps a long single-word account name and email on one line', async ({
  page,
}) => {
  const displayName = 'Mar' + 'a'.repeat(97)
  const email = 'm'.repeat(64) + '@example.test'
  await page.setViewportSize({ width: 768, height: 900 })
  await page.route('**/api/v1/account', (route) =>
    route.fulfill({
      json: { ...account, data: { ...account.data, displayName, email } },
    }),
  )
  await page.goto('/profile')
  const trigger = page.getByRole('button', { name: 'Open user menu' })
  await expect(trigger.getByText('MA', { exact: true })).toBeVisible()
  const isTruncated = (el: Element) =>
    el.scrollWidth > el.clientWidth &&
    getComputedStyle(el).textOverflow === 'ellipsis'
  expect(await trigger.getByText(displayName).evaluate(isTruncated)).toBe(true)
  await trigger.click()
  const menu = page.getByRole('menu')
  for (const label of [menu.getByText(displayName), menu.getByText(email)]) {
    expect(await label.evaluate(isTruncated)).toBe(true)
  }
})

for (const width of [375, 768, 1440]) {
  test(`a failed sign-out still leaves the workspace at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await signedIn(page)
    await page.route('**/api/v1/auth/sign-out', (route) =>
      route.abort('failed'),
    )
    await page.goto('/profile')
    await page.getByRole('button', { name: 'Open user menu' }).click()
    await page.getByRole('menuitem', { name: 'Sign out' }).click()
    await expect(page).toHaveURL('/sign-in')
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Open user menu' }),
    ).toHaveCount(0)
  })
}

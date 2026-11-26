import { expect, it } from 'vitest'
import { signInDestination } from './return-to'

it.each([
  null,
  '',
  'projects',
  'https://example.test',
  '//example.test',
  '/folder/..//example.test',
  '/\\example.test',
  '/\t/example.test',
])('falls back to organizations for %j', (value) => {
  expect(signInDestination(value)).toBe('/organizations')
})

it('preserves a local return path, search and fragment', () => {
  expect(signInDestination('/projects?view=mine#work')).toBe(
    '/projects?view=mine#work',
  )
})

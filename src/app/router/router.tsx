import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, Outlet } from 'react-router'
import { AppLayout } from '@/app/layouts/app-layout'
import { PublicLayout } from '@/app/layouts/public-layout'
import { LoadingIndicator } from '@/components/shared/loading-indicator'
const Placeholder = lazy(() => import('./placeholder-page'))
const NotFound = lazy(() => import('./not-found'))
const SessionRoute = lazy(() =>
  import('@/features/auth').then((feature) => ({
    default: feature.SessionRoute,
  })),
)
const RegisterPage = lazy(() =>
  import('@/features/auth').then((feature) => ({
    default: feature.RegisterPage,
  })),
)
const SignInPage = lazy(() =>
  import('@/features/auth').then((feature) => ({
    default: feature.SignInPage,
  })),
)
const FormExample = import.meta.env.DEV
  ? lazy(() => import('@/app/dev/form-example'))
  : null
export const router = createBrowserRouter([
  {
    element: (
      <Suspense
        fallback={
          <main className="grid min-h-dvh place-items-center">
            <LoadingIndicator />
          </main>
        }
      >
        <Outlet />
      </Suspense>
    ),
    children: [
      {
        element: (
          <SessionRoute access="public">
            <PublicLayout />
          </SessionRoute>
        ),
        children: [
          { path: 'register', element: <RegisterPage /> },
          { path: 'sign-in', element: <SignInPage /> },
        ],
      },
      {
        element: (
          <SessionRoute access="workspace">
            <AppLayout />
          </SessionRoute>
        ),
        children: [
          {
            element: (
              <Suspense fallback={<LoadingIndicator />}>
                <Outlet />
              </Suspense>
            ),
            children: [
              {
                index: true,
                element: <Navigate to="/organizations" replace />,
              },
              ...[
                'organizations',
                'projects',
                'sprint-planning',
                'settings',
                'profile',
              ].map((path) => ({ path, element: <Placeholder /> })),
              ...(FormExample
                ? [{ path: 'dev/form-example', element: <FormExample /> }]
                : []),
              { path: '*', element: <NotFound /> },
            ],
          },
        ],
      },
    ],
  },
])

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'

import { Shell } from './components/Shell'
import { Spinner, ToastProvider } from './components/ui'
import { ApiError, useMe } from './lib/api'
import { Budgets } from './pages/Budgets'
import { Goals } from './pages/Goals'
import { Landing } from './pages/Landing'
import { Overview } from './pages/Overview'
import { Settings } from './pages/Settings'
import { SetupNeeded, SignIn, SignUp } from './pages/SignIn'
import { ResetPassword } from './pages/ResetPassword'
import { Transactions } from './pages/Transactions'

const client = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 15_000 } },
})

function Gate() {
  const me = useMe()
  // useLocation keeps this component in step with the address bar: without it
  // a link to the reset page stayed on the previous screen.
  const { pathname } = useLocation()
  // Reachable while signed out: a person who forgot the password lands here.
  if (pathname === '/mot-de-passe-oublie') return <ResetPassword />

  if (me.isLoading && !me.data) {
    return (
      <div className="grid h-full place-items-center">
        <Spinner />
      </div>
    )
  }
  if (me.error instanceof ApiError) {
    if (me.error.status === 401) return <SignIn />
    if (me.error.status === 503) return <SetupNeeded message={me.error.message} />
  }
  if (me.error) return <SetupNeeded message={me.error.message} />

  // A visitor with an account goes straight to the dashboard. A visitor without
  // one sees the public home page first; their guest space still exists and the
  // buttons lead to it. The local development user counts as a visitor here.
  const authKind = me.data?.capabilities.auth
  const guest = authKind !== 'account' && authKind !== 'freebuff'

  return (
    <Routes>
      <Route path="/" element={guest ? <Landing /> : <Navigate to="/tableau-de-bord" replace />} />
      <Route path="/connexion" element={<SignIn />} />
      <Route path="/inscription" element={<SignUp />} />
      <Route element={<Shell />}>
        <Route path="tableau-de-bord" element={<Overview />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="budgets" element={<Budgets />} />
        <Route path="objectifs" element={<Goals />} />
        <Route path="reglages" element={<Settings />} />
        <Route path="*" element={<Navigate to="/tableau-de-bord" replace />} />
      </Route>
    </Routes>
  )
}

export function App() {
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <BrowserRouter>
          <Gate />
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
}

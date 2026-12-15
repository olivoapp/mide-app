import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { getSession, isActive, myMemberships, onAuthChange, type Membership } from './cloud/api'
import { friendlyError } from './cloud/errors'
import { AppCtx } from './app/context'
import { Button, ErrorBox, Spinner, Toaster } from './components/ui'
import Shell from './components/Shell'
import Login from './pages/Login'
import Welcome from './pages/Welcome'
import Pending from './pages/Pending'
import Respond from './pages/Respond'
import Jobs from './pages/Jobs'
import JobPage from './pages/JobPage'
import Portal from './pages/Portal'
import { useRoute } from './router'

const ORG_KEY = 'mide-org'

export default function App() {
  const route = useRoute()
  // Páginas públicas (sin cuenta): responder una prueba, portal de empleos y portal del candidato.
  const [p0, p1, p2] = route.parts
  let pub: React.ReactNode = null
  if (p0 === 'r' && p1) pub = <Respond token={p1} portal={route.query.get('portal')} />
  else if (p0 === 'empleos' && p1) pub = <Jobs slug={p1} />
  else if (p0 === 'empleo' && p1) pub = <JobPage key={p1} id={p1} applying={p2 === 'postular'} />
  else if (p0 === 'portal' && p1) pub = <Portal token={p1} />
  if (pub)
    return (
      <>
        {pub}
        <Toaster />
      </>
    )
  return (
    <>
      <Admin />
      <Toaster />
    </>
  )
}

function Admin() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    void getSession().then(setSession)
    return onAuthChange(setSession)
  }, [])

  if (session === undefined) return <Spinner />
  if (!session) return <Login />
  // key: al cambiar de usuario, todo se carga de cero.
  return <Signed key={session.user.id} session={session} />
}

function Signed({ session }: { session: Session }) {
  const [memberships, setMemberships] = useState<Membership[] | undefined>(undefined)
  const [orgId, setOrgId] = useState(() => localStorage.getItem(ORG_KEY) ?? '')
  const [error, setError] = useState('')
  const userId = session.user.id

  const reloadMemberships = useCallback(async () => {
    try {
      const list = await myMemberships(userId)
      setMemberships(list)
      setError('')
    } catch (e) {
      setError(friendlyError(e))
    }
  }, [userId])

  useEffect(() => {
    let alive = true
    myMemberships(userId)
      .then((list) => alive && setMemberships(list))
      .catch((e) => alive && setError(friendlyError(e)))
    return () => {
      alive = false
    }
  }, [userId])

  const switchOrg = useCallback((id: string) => {
    localStorage.setItem(ORG_KEY, id)
    setOrgId(id)
  }, [])

  if (error)
    return (
      <div className="mx-auto max-w-md space-y-4 p-6 py-16">
        <ErrorBox>{error}</ErrorBox>
        <Button onClick={reloadMemberships}>Reintentar</Button>
      </div>
    )
  if (!memberships) return <Spinner />
  if (memberships.length === 0)
    return <Welcome defaultName={(session.user.user_metadata?.name as string | undefined) ?? ''} onDone={reloadMemberships} />

  // Solo se entra a empresas aprobadas; si no hay ninguna, se muestra la espera.
  const active = memberships.filter(isActive)
  if (active.length === 0) return <Pending membership={memberships[0]} userId={userId} onChange={reloadMemberships} />
  const membership = active.find((m) => m.org.id === orgId) ?? active[0]
  return (
    <AppCtx.Provider value={{ session, membership, memberships: active, switchOrg, reloadMemberships }}>
      <Shell />
    </AppCtx.Provider>
  )
}

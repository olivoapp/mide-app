import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { getSession, myMemberships, onAuthChange, type Membership } from './cloud/api'
import { friendlyError } from './cloud/errors'
import { AppCtx } from './app/context'
import { Button, ErrorBox, Spinner, Toaster } from './components/ui'
import Shell from './components/Shell'
import Login from './pages/Login'
import Welcome from './pages/Welcome'
import Respond from './pages/Respond'
import { useRoute } from './router'

const ORG_KEY = 'mide-org'

export default function App() {
  const route = useRoute()
  // Quien responde una prueba no necesita cuenta.
  if (route.parts[0] === 'r' && route.parts[1])
    return (
      <>
        <Respond token={route.parts[1]} />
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

  const membership = memberships.find((m) => m.org.id === orgId) ?? memberships[0]
  return (
    <AppCtx.Provider value={{ session, membership, memberships, switchOrg, reloadMemberships }}>
      <Shell />
    </AppCtx.Provider>
  )
}

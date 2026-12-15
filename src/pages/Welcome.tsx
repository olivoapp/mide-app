import { useState } from 'react'
import { createOrg, joinOrg, signOut } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { Button, Card, ErrorBox, Input, Logo } from '../components/ui'

/** Primera vez: crear la empresa o unirse a una con el código. */
export default function Welcome({ defaultName, onDone }: { defaultName: string; onDone: () => Promise<void> }) {
  const [display, setDisplay] = useState(defaultName)
  const [org, setOrg] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState<'' | 'crear' | 'unirse'>('')
  const [error, setError] = useState('')

  async function run(kind: 'crear' | 'unirse') {
    setError('')
    if (!display.trim()) return setError('Escribe tu nombre.')
    if (kind === 'crear' && !org.trim()) return setError('Escribe el nombre de tu empresa o equipo.')
    if (kind === 'unirse' && !code.trim()) return setError('Escribe el código que te dieron.')
    setBusy(kind)
    try {
      if (kind === 'crear') await createOrg(org, display)
      else await joinOrg(code, display)
      await onDone()
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="mx-auto max-w-2xl p-4 py-10">
      <div className="mb-8 flex items-center gap-3">
        <Logo className="size-10" />
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">¡Bienvenido a TALENT ASSESS!</h1>
          <p className="text-black/60">Primero, dinos dónde trabajas.</p>
        </div>
      </div>
      <Input label="Tu nombre (así te verá tu equipo)" value={display} onChange={(e) => setDisplay(e.target.value)} />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Card>
          <h2 className="font-bold">Crear mi empresa</h2>
          <p className="mt-1 mb-4 text-sm text-black/60">Si eres el primero de tu empresa en usar la plataforma. El equipo de TALENT ASSESS la aprueba antes de que puedas usarla.</p>
          <Input placeholder="Nombre de la empresa" value={org} onChange={(e) => setOrg(e.target.value)} />
          <Button className="mt-3 w-full" busy={busy === 'crear'} onClick={() => run('crear')}>
            Crear
          </Button>
        </Card>
        <Card>
          <h2 className="font-bold">Unirme con un código</h2>
          <p className="mt-1 mb-4 text-sm text-black/60">Si un compañero ya creó la empresa y te pasó el código. Un administrador debe aprobarte para entrar.</p>
          <Input placeholder="Ej. 7F3A9C21" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="font-mono tracking-widest uppercase" />
          <Button variant="secondary" className="mt-3 w-full" busy={busy === 'unirse'} onClick={() => run('unirse')}>
            Unirme
          </Button>
        </Card>
      </div>
      <div className="mt-4">
        <ErrorBox>{error}</ErrorBox>
      </div>
      <button className="mt-8 text-sm text-black/50 underline" onClick={() => signOut()}>
        Cerrar sesión
      </button>
    </div>
  )
}

import { useState } from 'react'
import { signIn, signUp } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { Button, ErrorBox, Input, Logo } from '../components/ui'

export default function Login() {
  const [mode, setMode] = useState<'entrar' | 'crear'>('entrar')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (mode === 'crear' && !name.trim()) return setError('Escribe tu nombre.')
    if (password.length < 6) return setError('La contraseña debe tener al menos 6 caracteres.')
    setBusy(true)
    try {
      if (mode === 'entrar') await signIn(email, password)
      else await signUp(email, password, name)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Logo className="mx-auto size-14" />
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-brand">TALENT ASSESS</h1>
          <p className="mt-1 text-xs font-semibold tracking-widest text-accent uppercase">Recruitment · Assessment · Analytics</p>
          <p className="mt-3 text-black/60">Reclutamiento, selección y evaluación de talento en un solo lugar.</p>
        </div>
        <form onSubmit={submit} className="space-y-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-black/5">
          <h2 className="text-lg font-bold">{mode === 'entrar' ? 'Entrar' : 'Crear cuenta'}</h2>
          {mode === 'crear' && <Input label="Tu nombre" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />}
          <Input label="Correo" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          <Input
            label="Contraseña"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'}
          />
          <ErrorBox>{error}</ErrorBox>
          <Button type="submit" busy={busy} className="w-full">
            {mode === 'entrar' ? 'Entrar' : 'Crear cuenta'}
          </Button>
          <p className="text-center text-sm text-black/60">
            {mode === 'entrar' ? '¿Primera vez?' : '¿Ya tienes cuenta?'}{' '}
            <button type="button" className="font-semibold text-brand" onClick={() => (setMode(mode === 'entrar' ? 'crear' : 'entrar'), setError(''))}>
              {mode === 'entrar' ? 'Crea tu cuenta' : 'Entra'}
            </button>
          </p>
        </form>
        <p className="mt-6 text-center text-xs text-black/40">
          ¿Te mandaron una prueba? Abre el link que te enviaron; no necesitas cuenta.
        </p>
      </div>
    </div>
  )
}
